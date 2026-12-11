import { z } from "zod";
import { handle, LangSchema } from "@/lib/server/http";
import { translate } from "@/lib/server/engine";

export const maxDuration = 30;

const Input = z.object({ texts: z.array(z.string().max(3000)).max(30), language: LangSchema });

export async function POST(req: Request) {
  return handle(req, Input, (input) => translate(input));
}
