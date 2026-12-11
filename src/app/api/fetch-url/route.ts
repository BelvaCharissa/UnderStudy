import { z } from "zod";
import { parseHTML } from "linkedom";
import { Readability } from "@mozilla/readability";
import { handle, UserError } from "@/lib/server/http";
import { textToSections } from "@/lib/text";

export const maxDuration = 30;

const Input = z.object({ url: z.url().max(2000) });

/** Refuse obviously internal hosts so this route cannot be used to probe private networks. */
function isPublicHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
  if (h.startsWith("[") || h === "::1") return false;
  return true;
}

export async function POST(req: Request) {
  return handle(req, Input, async ({ url }) => {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || !isPublicHost(u.hostname)) {
      throw new UserError("Please use a public http(s) web page.");
    }
    const res = await fetch(u, {
      headers: { "user-agent": "UnderstudyBot/1.0 (+study material import)", accept: "text/html,text/plain" },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new UserError(`That page could not be opened (status ${res.status}). Try pasting its text instead.`);
    const type = res.headers.get("content-type") ?? "";
    const raw = (await res.text()).slice(0, 2_000_000);
    let title = u.hostname;
    let text = raw;
    if (type.includes("html")) {
      const { document } = parseHTML(raw);
      const article = new Readability(document as unknown as Document).parse();
      title = article?.title?.trim() || document.title || u.hostname;
      text = (article?.textContent ?? document.body?.textContent ?? "").replace(/\n{3,}/g, "\n\n");
    }
    const pages = textToSections(text);
    if (!pages.length || text.trim().length < 200) {
      throw new UserError("That page has too little readable text. Try pasting the text instead.");
    }
    return { title: title.slice(0, 120), pages: pages.slice(0, 60) };
  });
}
