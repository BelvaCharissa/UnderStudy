/**
 * Demo engine used only when no AI key is configured.
 * It is deterministic and clearly labelled in the UI as "Demo mode", so the app's flow
 * can be explored without an API key. It never pretends to be the real tutor.
 */
import { bm25, chunkPages, contentTokens, splitSentences, verifyQuote } from "../text";
import type { CallReply, Citation, Difficulty, Grade, Page, QuestionType, Topic, TutorReply, Slip } from "../types";

export const OCR_PLACEHOLDER = "[Demo mode: add an AI key to read photos and scans.]";

function firstLine(text: string): string {
  const line = text.split(/\n|(?<=[.!?])\s/)[0]?.trim() ?? "Section";
  return line.length > 48 ? line.slice(0, 45).trimEnd() + "…" : line;
}

export function topics(pages: Page[]): { title: string; topics: Omit<Topic, "id">[] } {
  const per = Math.max(1, Math.ceil(pages.length / Math.min(6, Math.max(1, Math.ceil(pages.length / 3)))));
  const out: Omit<Topic, "id">[] = [];
  for (let i = 0; i < pages.length; i += per) {
    const group = pages.slice(i, i + per);
    const sents = splitSentences(group.map((g) => g.text).join(" "));
    out.push({
      title: firstLine(group[0].text),
      summary: sents.slice(0, 2).join(" ").slice(0, 220),
      pageStart: group[0].n,
      pageEnd: group.at(-1)!.n,
    });
  }
  return { title: firstLine(pages[0]?.text ?? "My material"), topics: out };
}

const TEMPLATES: Record<QuestionType, (s: string) => string> = {
  why: (s) => `Why does the material say: "${s}"?`,
  what_if: (s) => `What would happen if the following were no longer true: "${s}"?`,
  explain: (s) => `Explain in your own words: "${s}"`,
  spot_mistake: (s) => `Spot the mistake: "${negate(s)}"`,
  apply: (s) => `Give a new example of this idea: "${s}"`,
};

function negate(s: string): string {
  if (/\bis\b/.test(s)) return s.replace(/\bis\b/, "is not");
  if (/\bare\b/.test(s)) return s.replace(/\bare\b/, "are not");
  if (/\bcan\b/.test(s)) return s.replace(/\bcan\b/, "cannot");
  return `It is never true that ${s.charAt(0).toLowerCase()}${s.slice(1)}`;
}

export function questions(input: {
  pages: Page[];
  count: number;
  types: QuestionType[];
  avoid: string[];
  difficulty: Difficulty;
}): { type: QuestionType; prompt: string; referenceAnswer: string; rubric: string[]; citation: Citation }[] {
  const sents = input.pages.flatMap((p) =>
    splitSentences(p.text)
      .filter((s) => s.split(" ").length >= 7 && s.split(" ").length <= 40)
      .map((s) => ({ page: p.n, s })),
  );
  const out = [];
  let k = input.avoid.length;
  for (let i = 0; i < input.count && sents.length; i++, k++) {
    const pick = sents[(k * 7) % sents.length];
    const type = input.types[i % input.types.length];
    out.push({
      type,
      prompt: TEMPLATES[type](pick.s),
      referenceAnswer: pick.s,
      rubric: contentTokens(pick.s).slice(0, 3).map((t) => `Mentions "${t}"`),
      citation: { page: pick.page, quote: pick.s, verified: true },
    });
  }
  return out;
}

export function grade(input: {
  question: { referenceAnswer: string };
  answer: string;
  pages: Page[];
}): Grade {
  const ref = new Set(contentTokens(input.question.referenceAnswer));
  const ans = new Set(contentTokens(input.answer));
  let hit = 0;
  for (const t of ref) if (ans.has(t)) hit++;
  const score = input.answer.trim() ? Math.round((hit / Math.max(1, ref.size)) * 100) : 0;
  const cite = verifyQuote(input.question.referenceAnswer, input.pages) ?? {
    page: input.pages[0]?.n ?? 1,
    quote: input.question.referenceAnswer,
    verified: false,
  };
  return {
    score,
    right: hit ? [`You used ${hit} of the key words from the material.`] : [],
    missing: score < 80 ? ["Compare your answer with the quote below."] : [],
    notCovered: [],
    explanation: input.answer.trim()
      ? "Demo mode marks by word overlap only. Add an AI key for real marking."
      : "No answer was given. Here is what the material says.",
    citation: cite,
  };
}

export function ask(input: { question: string; pages: Page[] }, notCovered: string): TutorReply {
  const hits = bm25(input.question, chunkPages(input.pages), 1);
  if (!hits.length || hits[0].score < 2.5) {
    return { covered: false, answer: notCovered, citations: [], nearbyTopics: [] };
  }
  const c = hits[0].chunk;
  const quote = splitSentences(c.text)[0] ?? c.text.slice(0, 200);
  return {
    covered: true,
    answer: `Demo mode: the closest passage is on page ${c.page}.`,
    citations: [{ page: c.page, quote, verified: true }],
    nearbyTopics: [],
  };
}

/** Demo version of a call: asks the next template question without reacting to the answer. */
export function callReply(pages: Page[], answered: number): CallReply {
  const [q] = questions({ pages, count: 1, types: ["explain"], avoid: Array(answered).fill(""), difficulty: "easy" });
  return { say: q?.prompt ?? "Tell me what this topic is about.", understood: answered ? "partly" : null };
}

/** Demo version of "Teach Studdy": real sentences from the material with one of them negated. */
export function slip(pages: Page[]): Slip {
  const lines = pages
    .flatMap((p) => splitSentences(p.text).map((s) => ({ page: p.n, s })))
    .filter(({ s }) => s.split(" ").length >= 7 && s.split(" ").length <= 35)
    .slice(0, 4);
  const wrongLine = Math.min(2, Math.max(0, lines.length - 1));
  const right = lines[wrongLine] ?? { page: pages[0]?.n ?? 1, s: "" };
  return {
    lines: lines.map(({ s }, i) => (i === wrongLine ? negate(s) : s)),
    wrongLine,
    correction: right.s,
    citation: { page: right.page, quote: right.s, verified: true },
  };
}
