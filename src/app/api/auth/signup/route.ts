import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";
import { limited } from "@/lib/server/http";

const Input = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.email().max(200),
  password: z.string().min(8).max(200),
});

/**
 * Creates an account that can sign in straight away (no confirmation email to wait for during a demo).
 * The browser then signs in with the same email and password.
 */
export async function POST(req: Request) {
  if (limited(req, 5, 10 * 60_000, "signup")) {
    return Response.json({ error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  }
  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Enter your name, a valid email and a password of at least 8 characters." }, { status: 400 });
  }
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: "Sign-up isn't available right now." }, { status: 503 });
  const { name, email, password } = parsed.data;
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
  if (error) {
    const exists = /already|registered|exists/i.test(error.message);
    return Response.json(
      { error: exists ? "There's already an account with this email. Log in instead." : "We couldn't create your account. Please try again." },
      { status: exists ? 409 : 500 },
    );
  }
  return Response.json({ ok: true });
}
