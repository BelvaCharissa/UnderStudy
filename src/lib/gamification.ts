import type { AnswerRecord, SessionRecord } from "./types";

/** XP for one marked answer: effort counts, understanding counts more. */
export function xpForAnswer(score: number): number {
  return 5 + Math.round(score / 10);
}

export const SESSION_BONUS = 10;

export function totalXp(answers: AnswerRecord[], sessions: SessionRecord[]): number {
  return answers.reduce((a, x) => a + xpForAnswer(x.grade.score), 0) + sessions.length * SESSION_BONUS;
}

/** XP needed to reach a level: 0, 60, 180, 360, 600 … (60 × triangular numbers). */
export function xpForLevel(level: number): number {
  return (60 * (level - 1) * level) / 2;
}

export function levelInfo(xp: number) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, xpIntoLevel: xp - from, xpForNext: to - from, progress: (xp - from) / (to - from) };
}

export function dayKey(ts: number | Date): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

export function daysBetween(fromKey: string, toKey: string): number {
  const [y1, m1, d1] = fromKey.split("-").map(Number);
  const [y2, m2, d2] = toKey.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function xpByDay(answers: AnswerRecord[], sessions: SessionRecord[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of answers) m.set(dayKey(a.at), (m.get(dayKey(a.at)) ?? 0) + xpForAnswer(a.grade.score));
  for (const s of sessions) m.set(dayKey(s.at), (m.get(dayKey(s.at)) ?? 0) + SESSION_BONUS);
  return m;
}

/** Consecutive study days ending today (or yesterday, so the streak isn't lost before you study today). */
export function streak(answers: AnswerRecord[], today = dayKey(Date.now())): { days: number; activeToday: boolean } {
  const days = new Set(answers.map((a) => dayKey(a.at)));
  const activeToday = days.has(today);
  let cur = activeToday ? today : addDays(today, -1);
  let n = 0;
  while (days.has(cur)) {
    n++;
    cur = addDays(cur, -1);
  }
  return { days: n, activeToday };
}

export interface Quest {
  id: string;
  title: string;
  progress: number;
  target: number;
}

/** Three small goals for today, refreshed daily. */
export function dailyQuests(answers: AnswerRecord[], sessions: SessionRecord[], goalXp: number, today = dayKey(Date.now())): Quest[] {
  const todays = answers.filter((a) => dayKey(a.at) === today);
  const xp = xpByDay(answers, sessions).get(today) ?? 0;
  return [
    { id: "xp", title: `Earn ${goalXp} XP`, progress: Math.min(xp, goalXp), target: goalXp },
    { id: "answers", title: "Answer 5 questions", progress: Math.min(todays.length, 5), target: 5 },
    { id: "great", title: "Score 80+ on 2 answers", progress: Math.min(todays.filter((a) => a.grade.score >= 80).length, 2), target: 2 },
  ];
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export function badges(opts: {
  answers: AnswerRecord[];
  xp: number;
  streakDays: number;
  strongTopics: number;
  recoveredTopics: number;
  materials: number;
}): Badge[] {
  return [
    { id: "first", title: "First answer", description: "Answer your first question", unlocked: opts.answers.length > 0 },
    { id: "streak3", title: "On a roll", description: "Study 3 days in a row", unlocked: opts.streakDays >= 3 },
    { id: "strong", title: "Got it", description: "Make a topic strong", unlocked: opts.strongTopics > 0 },
    { id: "comeback", title: "Comeback", description: "Turn a weak topic strong", unlocked: opts.recoveredTopics > 0 },
    { id: "xp250", title: "250 XP", description: "Earn 250 XP in total", unlocked: opts.xp >= 250 },
    { id: "library", title: "Collector", description: "Study 3 different materials", unlocked: opts.materials >= 3 },
  ];
}

export function greeting(name: string, now = new Date()): string {
  const h = now.getHours();
  const part = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const first = name.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}!` : `${part}!`;
}
