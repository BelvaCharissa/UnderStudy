import { z, type ZodType } from "zod";
import { AiUnavailableError } from "./ai";
import { currentUser } from "../supabase/server";
import { supabaseConfigured } from "../supabase/env";

/** An error whose message is safe to show to the learner. */
export class UserError extends Error {}

const hits = new Map<string, { n: number; reset: number }>();

/** Best-effort per-IP rate limit so the free AI quota survives judging. */
export function limited(req: Request, max = 60, windowMs = 60_000, bucket = "ai"): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const id = `${bucket}:${ip}`;
  const cur = hits.get(id);
  if (!cur || cur.reset < now) {
    hits.set(id, { n: 1, reset: now + windowMs });
    return false;
  }
  cur.n++;
  return cur.n > max;
}

export async function handle<I, O>(req: Request, schema: ZodType<I>, run: (input: I) => Promise<O>) {
  if (limited(req)) {
    return Response.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  }
  // AI routes are for signed-in learners only, so the shared model quota can't be drained anonymously.
  if (supabaseConfigured && !(await currentUser())) {
    return Response.json({ error: "Please log in again." }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request.", issues: z.treeifyError(parsed.error) }, { status: 400 });
  }
  try {
    return Response.json(await run(parsed.data));
  } catch (err) {
    if (err instanceof UserError) return Response.json({ error: err.message }, { status: 422 });
    console.error("[api]", err);
    if (err instanceof AiUnavailableError) {
      return Response.json(
        { error: "The AI tutor is busy right now. Please try again in a moment." },
        { status: 503 },
      );
    }
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export const PageSchema = z.object({ n: z.number().int().min(1), text: z.string().max(40_000) });
export const PagesSchema = z.array(PageSchema).min(1).max(120);
export const LangSchema = z.string().min(2).max(8);
