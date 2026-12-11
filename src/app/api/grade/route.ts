import { z } from "zod";
import { handle, LangSchema, PagesSchema } from "@/lib/server/http";
import { gradeAnswer } from "@/lib/server/engine";
import { QUESTION_TYPES } from "@/lib/types";

export const maxDuration = 60;

const Input = z.object({
  question: z.object({
    prompt: z.string().max(2000),
    type: z.enum(QUESTION_TYPES),
    referenceAnswer: z.string().max(3000),
    rubric: z.array(z.string().max(500)).max(6),
  }),
  answer: z.string().max(6000),
  pages: PagesSchema,
  language: LangSchema,
});

export async function POST(req: Request) {
  return handle(req, Input, (input) => gradeAnswer(input));
}
