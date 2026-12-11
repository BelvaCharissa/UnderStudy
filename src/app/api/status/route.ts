import { connection } from "next/server";
import { aiEnabled } from "@/lib/server/ai";
import { supabaseConfigured } from "@/lib/supabase/env";

export async function GET() {
  await connection();
  return Response.json({ ai: aiEnabled, accounts: supabaseConfigured });
}
