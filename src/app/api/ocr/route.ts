import { z } from "zod";
import { handle } from "@/lib/server/http";
import { readImages } from "@/lib/server/engine";

export const maxDuration = 120;

const Input = z.object({
  images: z
    .array(z.object({ data: z.string().max(4_000_000), mediaType: z.enum(["image/png", "image/jpeg", "image/webp"]) }))
    .min(1)
    .max(10),
});

export async function POST(req: Request) {
  return handle(req, Input, (input) => readImages(input));
}
