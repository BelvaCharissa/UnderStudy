import { generateText, Output, type ModelMessage } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { ZodType } from "zod";

/**
 * Model access with a fallback chain.
 *
 * 1. GOOGLE_GENERATIVE_AI_API_KEY set  -> Gemini API directly (free tier friendly).
 * 2. AI_GATEWAY_API_KEY or USE_AI_GATEWAY=1 -> Vercel AI Gateway.
 * 3. Neither -> the app runs in clearly labelled demo mode (see mock.ts).
 */
const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
const google = googleKey ? createGoogleGenerativeAI({ apiKey: googleKey }) : null;

const GOOGLE_MODELS = (
  process.env.GEMINI_MODELS ?? "gemini-3.5-flash,gemini-flash-latest,gemini-3.5-flash-lite,gemini-flash-lite-latest"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const GATEWAY_MODELS = (process.env.GATEWAY_MODELS ?? "google/gemini-3.8-flash,google/gemini-3.5-flash-lite")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const useGateway = !google && (!!process.env.AI_GATEWAY_API_KEY || process.env.USE_AI_GATEWAY === "1");

export const aiEnabled = !!google || useGateway;

export class AiUnavailableError extends Error {}

/** Start a second model if the first has not answered by then (Gemini latency varies a lot). */
const HEDGE_AFTER_MS = Number(process.env.AI_HEDGE_MS ?? 4_000);

/** Models that hit a quota limit are skipped for a while instead of slowing every request down. */
const cooling = new Map<string, number>();
const COOL_MS = 30 * 60_000;
function isQuotaError(err: unknown) {
  const m = err instanceof Error ? err.message : String(err);
  return /quota|per ?day|RESOURCE_EXHAUSTED/i.test(m);
}

export async function runObject<T>(opts: {
  schema: ZodType<T>;
  system: string;
  prompt?: string;
  messages?: ModelMessage[];
  temperature?: number;
  timeoutMs?: number;
  reasoning?: "none" | "low" | "medium" | "high";
}): Promise<{ data: T; model: string }> {
  const all = google ? GOOGLE_MODELS : GATEWAY_MODELS;
  const now = Date.now();
  const available = all.filter((m) => (cooling.get(m) ?? 0) < now);
  const models = available.length ? available : all;
  const controller = new AbortController();
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? 40_000);

  const attempt = async (id: string) => {
    const { output } = await generateText({
      model: google ? google(id) : id,
      system: opts.system,
      ...(opts.messages ? { messages: opts.messages } : { prompt: opts.prompt ?? "" }),
      temperature: opts.temperature ?? 0.3,
      // Low thinking keeps answers fast enough for a study session; grounding comes from the prompt and quote checks.
      reasoning: opts.reasoning ?? "low",
      output: Output.object({ schema: opts.schema }),
      abortSignal: AbortSignal.any([controller.signal, timeout]),
      maxRetries: 1,
    });
    return { data: output as T, model: id };
  };

  return new Promise((resolve, reject) => {
    let next = 0;
    let running = 0;
    let done = false;
    let lastError: unknown = null;
    let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

    const launch = () => {
      if (done || next >= models.length) return;
      const id = models[next++];
      running++;
      clearTimeout(hedgeTimer);
      hedgeTimer = setTimeout(launch, HEDGE_AFTER_MS);
      attempt(id).then(
        (r) => {
          if (done) return;
          done = true;
          clearTimeout(hedgeTimer);
          controller.abort();
          resolve(r);
        },
        (err) => {
          running--;
          if (done) return;
          lastError = err;
          if (isQuotaError(err)) cooling.set(id, Date.now() + COOL_MS);
          console.error(`[ai] ${id} failed:`, err instanceof Error ? err.message.slice(0, 300) : err);
          if (next < models.length) launch();
          else if (running === 0) {
            done = true;
            clearTimeout(hedgeTimer);
            reject(new AiUnavailableError(lastError instanceof Error ? lastError.message.slice(0, 200) : "All models failed"));
          }
        },
      );
    };
    launch();
  });
}
