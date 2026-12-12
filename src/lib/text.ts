import type { Page } from "./types";

/** Lowercase word tokens (unicode letters/numbers), for matching and retrieval. */
export function tokens(s: string): string[] {
  return (s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((t) => t.length > 1);
}

const STOP = new Set(
  "the a an and or of to in on for is are was were be been it its this that with as by at from into than then so if not no do does did can could should would will may might what why how when which who whom your you we our they their there here about also more most less very just only each other such some any all".split(
    " ",
  ),
);

export function contentTokens(s: string): string[] {
  return tokens(s).filter((t) => !STOP.has(t));
}

export function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export interface Chunk {
  page: number;
  text: string;
}

/** Split pages into ~700 character chunks on sentence boundaries, keeping the page number. */
/** True when almost every important word of a claim also appears in the material. Word endings are ignored. */
export function wordsAppearIn(claim: string, pages: Page[]): boolean {
  const stem = (word: string) => word.slice(0, 5);
  const words = contentTokens(claim).map(stem);
  const material = new Set(pages.flatMap((p) => contentTokens(p.text)).map(stem));
  return words.length > 2 && words.filter((w) => material.has(w)).length / words.length >= 0.75;
}

export function chunkPages(pages: Page[], size = 700): Chunk[] {
  const out: Chunk[] = [];
  for (const p of pages) {
    const sentences = splitSentences(p.text);
    let buf = "";
    for (const s of sentences) {
      if (buf && buf.length + s.length > size) {
        out.push({ page: p.n, text: buf.trim() });
        buf = "";
      }
      buf += s + " ";
    }
    if (buf.trim()) out.push({ page: p.n, text: buf.trim() });
  }
  return out;
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?।。！？])\s+|\s+(?=•)|\s+(?=\d+\.\s)/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
}

/** Okapi BM25 over chunks. Returns chunks with scores, best first. */
export function bm25(query: string, chunks: Chunk[], k = 6): { chunk: Chunk; score: number }[] {
  const q = [...new Set(contentTokens(query))];
  if (!q.length || !chunks.length) return [];
  const docs = chunks.map((c) => contentTokens(c.text));
  const avg = docs.reduce((a, d) => a + d.length, 0) / docs.length || 1;
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const N = docs.length;
  const k1 = 1.4,
    b = 0.75;
  const scored = docs.map((d, i) => {
    const tf = new Map<string, number>();
    for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const t of q) {
      const f = tf.get(t);
      if (!f) continue;
      const n = df.get(t) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avg)));
    }
    return { chunk: chunks[i], score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, k);
}

/**
 * Find a quote in the material. Returns the best matching page and the exact source sentence(s).
 * A quote counts as verified when at least 80% of its content words appear in one sentence window.
 */
export function verifyQuote(
  quote: string,
  pages: Page[],
  preferredPage?: number,
): { page: number; quote: string; verified: boolean } | null {
  const q = normalise(quote);
  if (!q) return null;
  const ordered = preferredPage
    ? [...pages].sort((a, b) => Math.abs(a.n - preferredPage) - Math.abs(b.n - preferredPage))
    : pages;
  for (const p of ordered) {
    if (normalise(p.text).includes(q)) return { page: p.n, quote: quote.trim(), verified: true };
  }
  const qt = new Set(contentTokens(quote));
  if (!qt.size) return null;
  let best: { page: number; quote: string; ratio: number } | null = null;
  for (const p of ordered) {
    const sents = splitSentences(p.text);
    for (let i = 0; i < sents.length; i++) {
      for (let w = 1; w <= 2 && i + w <= sents.length; w++) {
        const win = sents.slice(i, i + w).join(" ");
        const wt = new Set(contentTokens(win));
        let hit = 0;
        for (const t of qt) if (wt.has(t)) hit++;
        const ratio = hit / qt.size;
        if (!best || ratio > best.ratio + 0.001) best = { page: p.n, quote: win, ratio };
      }
    }
  }
  if (!best || best.ratio < 0.35) return null;
  return { page: best.page, quote: best.quote, verified: best.ratio >= 0.8 };
}

/** Pages formatted with page markers for prompts, capped at maxChars. */
export function pagesForPrompt(pages: Page[], maxChars = 110_000): string {
  let out = "";
  for (const p of pages) {
    const block = `[[page ${p.n}]]\n${p.text.trim()}\n\n`;
    if (out.length + block.length > maxChars) break;
    out += block;
  }
  return out;
}

export function totalChars(pages: Page[]): number {
  return pages.reduce((a, p) => a + p.text.length, 0);
}

/** Split long plain text into numbered sections of roughly `size` characters, on paragraph boundaries. */
export function textToSections(text: string, size = 2200): Page[] {
  const paras = text
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+\n/g, "\n").trim())
    .filter(Boolean);
  const pages: Page[] = [];
  let buf = "";
  for (const para of paras) {
    if (buf && buf.length + para.length > size) {
      pages.push({ n: pages.length + 1, text: buf.trim() });
      buf = "";
    }
    buf += para + "\n\n";
  }
  if (buf.trim()) pages.push({ n: pages.length + 1, text: buf.trim() });
  return pages;
}
