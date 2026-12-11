import { z } from "zod";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

const KEYS = ["materials", "answers", "questions", "sessions", "settings", "profile"] as const;

/** The learner's saved state: every key in one response. */
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in." }, { status: 401 });
  const sb = await supabaseServer();
  const { data, error } = await sb.from("user_state").select("key, value").eq("user_id", user.id);
  if (error) {
    console.error("[state]", error.message);
    return Response.json({ error: "Your saved progress couldn't be loaded." }, { status: 503 });
  }
  return Response.json({ state: Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) });
}

const Put = z.object({ key: z.enum(KEYS), value: z.unknown() });

export async function PUT(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in." }, { status: 401 });
  const parsed = Put.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const sb = await supabaseServer();
  const { error } = await sb
    .from("user_state")
    .upsert({ user_id: user.id, key: parsed.data.key, value: parsed.data.value, updated_at: new Date().toISOString() });
  if (error) {
    console.error("[state]", error.message);
    return Response.json({ error: "Couldn't save." }, { status: 503 });
  }
  return Response.json({ ok: true });
}

/** Delete all of the learner's saved material and progress. */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not signed in." }, { status: 401 });
  const sb = await supabaseServer();
  const { error } = await sb.from("user_state").delete().eq("user_id", user.id);
  if (error) return Response.json({ error: "Couldn't delete." }, { status: 503 });
  return Response.json({ ok: true });
}
