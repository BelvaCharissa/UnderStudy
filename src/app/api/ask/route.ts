import { z } from "zod";
import { handle, LangSchema, PagesSchema } from "@/lib/server/http";
import { askTutor } from "@/lib/server/engine";

export const maxDuration = 60;

const Input = z.object({
  question: z.string().min(1).max(1000),
  pages: PagesSchema,
  topics: z.array(z.string().max(200)).max(20),
  language: LangSchema,
  history: z.array(z.object({ role: z.enum(["user", "tutor"]), text: z.string().max(2000) })).max(10),
});

export async function POST(req: Request) {
  return handle(req, Input, (input) => askTutor(input));
}
