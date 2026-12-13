"use client";

import type { AiEnvelope, CallLine, CallReply, Citation, Difficulty, Grade, Page, QuestionType, Retelling, Slip, Topic, TutorReply, Twist } from "./types";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("You seem to be offline. Check your connection and try again.", 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error ?? "Something went wrong. Please try again.", res.status);
  return json as T;
}

type CallBody = { topic: { title: string; summary: string }; pages: Page[]; language: string; name: string; lines: CallLine[] };

/** The AI is busy or out of reach. A log-in or input problem is something else. */
export const aiMissing = (e: unknown) => e instanceof ApiError && (e.status === 0 || e.status === 429 || e.status >= 500);

export const api = {
  topics: (b: { pages: Page[]; language: string; hint?: string }) =>
    post<AiEnvelope<{ title: string; topics: Omit<Topic, "id">[] }>>("/api/topics", b),
  questions: (b: {
    topic: { title: string; summary: string };
    pages: Page[];
    language: string;
    difficulty: Difficulty;
    count: number;
    types: QuestionType[];
    avoid: string[];
  }) =>
    post<
      AiEnvelope<{ type: QuestionType; prompt: string; referenceAnswer: string; rubric: string[]; citation: Citation }[]>
    >("/api/questions", b),
  grade: (b: {
    question: { prompt: string; type: QuestionType; referenceAnswer: string; rubric: string[] };
    answer: string;
    pages: Page[];
    language: string;
  }) => post<AiEnvelope<Grade>>("/api/grade", b),
  secondLook: (b: {
    question: { prompt: string; type: QuestionType; referenceAnswer: string; rubric: string[] };
    answer: string;
    reason: string;
    pages: Page[];
    language: string;
  }) => post<AiEnvelope<{ grade: Grade; note: string }>>("/api/second-look", b),
  retell: (b: { question: string; point: string; answer: string; seen: string[]; pages: Page[]; language: string }) =>
    post<AiEnvelope<Retelling>>("/api/retell", b),
  twist: (b: { topic: { title: string; summary: string }; pages: Page[]; language: string; avoid: string[] }) => post<AiEnvelope<Twist>>("/api/twist", b),
  ask: (b: {
    question: string;
    pages: Page[];
    topics: string[];
    language: string;
    history: { role: "user" | "tutor"; text: string }[];
  }) => post<AiEnvelope<TutorReply>>("/api/ask", b),
  translate: (b: { texts: string[]; language: string }) => post<AiEnvelope<string[]>>("/api/translate", b),
  fetchUrl: (b: { url: string }) => post<{ title: string; pages: Page[] }>("/api/fetch-url", b),
  explain: (b: { topic: { title: string; summary: string }; pages: Page[]; language: string }) =>
    post<AiEnvelope<{ parts: { text: string; citation: Citation }[] }>>("/api/explain", b),
  teach: (b: { topic: { title: string; summary: string }; pages: Page[]; language: string; avoid: string[] }) => post<AiEnvelope<Slip>>("/api/teach", b),
  call: (b: CallBody) => post<AiEnvelope<CallReply>>("/api/call", { ...b, finished: false }),
  callReport: (b: CallBody) => post<AiEnvelope<Grade>>("/api/call", { ...b, finished: true }),
  ocr: (b: { images: { data: string; mediaType: string }[] }) => post<AiEnvelope<string[]>>("/api/ocr", b),
};
