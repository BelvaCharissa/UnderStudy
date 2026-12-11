import { randomBytes } from "crypto";
import { supabaseAdmin } from "@/lib/supabase/server";
import { limited } from "@/lib/server/http";

/**
 * "Try without an account": makes a private, throwaway guest account so judges and curious learners can
 * explore with nothing to fill in. Each guest gets their own account, so nobody sees anyone else's work.
 */
export async function POST(req: Request) {
  if (limited(req, 4, 10 * 60_000, "guest")) {
    return Response.json({ error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  }
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: "Guest access isn't available right now." }, { status: 503 });
  const id = randomBytes(6).toString("hex");
  const email = `guest-${id}@guest.understudy.app`;
  const password = randomBytes(18).toString("base64url");
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name: "", guest: true },
  });
  if (error) return Response.json({ error: "Guest access isn't available right now." }, { status: 500 });
  return Response.json({ email, password });
}
