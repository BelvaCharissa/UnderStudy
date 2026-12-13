import { APICallError, generateText, Output, type ModelMessage } from "ai";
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

// On the free tier each Flash model has its own small daily quota, so several are listed before the high-quota Lite models.
const GOOGLE_MODELS = (
  process.env.GEMINI_MODELS ??
  "gemini-3.5-flash,gemini-3.8-flash,gemini-3.7-flash,gemini-3.6-flash,gemini-3-flash-preview,gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-lite-latest"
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
const HEDGE_AFTER_MS = Number(process.env.AI_HEDGE_MS ?? 2_000);

/** Models that hit a quota limit or are overloaded are skipped for a while instead of slowing every request down. */
const cooling = new Map<string, number>();
const DAY_LIMIT_COOL_MS = 30 * 60_000;
const MINUTE_LIMIT_COOL_MS = 45_000;
const OVERLOAD_COOL_MS = 60_000;

/** How long to skip a model after this error: long for a daily limit, short for a per-minute one or an overload, 0 for anything else. */
function coolingTime(err: unknown) {
  const text = `${err instanceof Error ? err.message : err} ${APICallError.isInstance(err) ? err.responseBody : ""}`;
  if (/high demand|overloaded|UNAVAILABLE/i.test(text)) return OVERLOAD_COOL_MS;
  if (!/quota|RESOURCE_EXHAUSTED/i.test(text)) return 0;
  return /per ?day/i.test(text) ? DAY_LIMIT_COOL_MS : MINUTE_LIMIT_COOL_MS;
}

export async function runObject<T>(opts: {
  schema: ZodType<T>;
  system: string;
  prompt?: string;
  messages?: ModelMessage[];
  temperature?: number;
  timeoutMs?: number;
  reasoning?: "none" | "low" | "medium" | "high";
  /** Try the quick Lite models first. Only a second look at a mark starts with a bigger model. */
  fast?: boolean;
}): Promise<{ data: T; model: string }> {
  const all = google ? GOOGLE_MODELS : GATEWAY_MODELS;
  const now = Date.now();
  const available = all.filter((m) => (cooling.get(m) ?? 0) < now);
  const usable = available.length ? available : all;
  const isLite = (m: string) => m.includes("lite");
  const lite = usable.filter(isLite);
  const full = usable.filter((m) => !isLite(m));
  // A quick model is always next in line, so a slow or overloaded first model costs two seconds at most.
  const models = opts.fast ? [...lite, ...full] : [...full.slice(0, 1), ...lite, ...full.slice(1)];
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
      // No retries: the next model in the chain answers sooner than a second try.
      maxRetries: 0,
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
          const cool = coolingTime(err);
          if (cool) cooling.set(id, Date.now() + cool);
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
