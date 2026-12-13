import { z } from "zod";
import { handle, LangSchema, PagesSchema } from "@/lib/server/http";
import { makeTwist } from "@/lib/server/engine";

export const maxDuration = 60;

const Input = z.object({
  topic: z.object({ title: z.string().min(1).max(200), summary: z.string().max(1000) }),
  pages: PagesSchema,
  language: LangSchema,
  avoid: z.array(z.string().max(1000)).max(10),
});

export async function POST(req: Request) {
  return handle(req, Input, (input) => makeTwist(input));
}
