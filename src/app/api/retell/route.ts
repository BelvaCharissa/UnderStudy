import { z } from "zod";
import { handle, LangSchema, PagesSchema } from "@/lib/server/http";
import { retell } from "@/lib/server/engine";

export const maxDuration = 60;

const Input = z.object({
  question: z.string().max(2000),
  point: z.string().min(1).max(600),
  answer: z.string().max(6000),
  /** explanations already on screen, so the next one is different */
  seen: z.array(z.string().max(2000)).max(6),
  pages: PagesSchema,
  language: LangSchema,
});

export async function POST(req: Request) {
  return handle(req, Input, (input) => retell(input));
}
