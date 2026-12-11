import { z } from "zod";
import { handle, LangSchema, PagesSchema } from "@/lib/server/http";
import { makeTopics } from "@/lib/server/engine";

export const maxDuration = 60;

const Input = z.object({ pages: PagesSchema, language: LangSchema, hint: z.string().max(120).optional() });

export async function POST(req: Request) {
  return handle(req, Input, (input) => makeTopics(input));
}
