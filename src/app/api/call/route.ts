import { z } from "zod";
import { handle, LangSchema, PagesSchema } from "@/lib/server/http";
import { callReply, callReport } from "@/lib/server/engine";

export const maxDuration = 60;

const Input = z.object({
  topic: z.object({ title: z.string().min(1).max(200), summary: z.string().max(1000) }),
  pages: PagesSchema,
  language: LangSchema,
  name: z.string().max(80),
  lines: z.array(z.object({ by: z.enum(["studdy", "learner"]), text: z.string().min(1).max(2000) })).max(30),
  /** true once the learner hangs up: mark the call instead of carrying it on */
  finished: z.boolean(),
});

export async function POST(req: Request) {
  return handle(req, Input, async ({ finished, ...call }) => (finished ? callReport(call) : callReply(call)));
}
