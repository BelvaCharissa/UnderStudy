import { z } from "zod";
import { handle, LangSchema, PagesSchema } from "@/lib/server/http";
import { makeQuestions } from "@/lib/server/engine";
import { QUESTION_TYPES } from "@/lib/types";

export const maxDuration = 60;

const Input = z.object({
  topic: z.object({ title: z.string().max(200), summary: z.string().max(1000) }),
  pages: PagesSchema,
  language: LangSchema,
  difficulty: z.enum(["easy", "medium", "hard"]),
  count: z.number().int().min(1).max(6),
  types: z.array(z.enum(QUESTION_TYPES)).min(1),
  avoid: z.array(z.string().max(600)).max(40),
});

export async function POST(req: Request) {
  return handle(req, Input, (input) => makeQuestions(input));
}
