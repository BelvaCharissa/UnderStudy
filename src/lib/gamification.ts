import type { Translate } from "./i18n";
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
    { id: "xp", title: "Earn {0} XP", progress: Math.min(xp, goalXp), target: goalXp },
    { id: "answers", title: "Answer 5 questions", progress: Math.min(todays.length, 5), target: 5 },
    { id: "great", title: "Score 80+ on 2 answers", progress: Math.min(todays.filter((a) => a.grade.score >= 80).length, 2), target: 2 },
  ];
}

export interface Badge {
  id: string;
  title: string;
  /** what to do to earn it */
  description: string;
  progress: number;
  target: number;
  unlocked: boolean;
}

/** Longest run of study days ever, so a badge stays earned after a break. */
export function bestStreak(answers: AnswerRecord[]): number {
  const days = new Set(answers.map((a) => dayKey(a.at)));
  let best = 0;
  for (const day of days) {
    if (days.has(addDays(day, -1))) continue;
    let n = 1;
    while (days.has(addDays(day, n))) n++;
    best = Math.max(best, n);
  }
  return best;
}

/** Rounds of "Teach Studdy" are saved as answers that open with what Studdy said. */
export const TEACH_PREFIX = "Studdy said:";

/** Answers from a "Twist test" open with this. */
export const TWIST_PREFIX = "Twist test:";

/** From this many points lower in the new situation, the understanding did not carry over. */
export const CARRY_OVER_GAP = 25;

/** Spoken exams are saved as answers that open with this. */
export const CALL_PREFIX = "Call with Studdy:";

export function badges(opts: { answers: AnswerRecord[]; xp: number; strongTopics: number; recoveredTopics: number; materials: number; levelsDone: number }): Badge[] {
  const taught = opts.answers.filter((a) => a.question.startsWith(TEACH_PREFIX) && a.grade.score >= 60).length;
  const sharp = opts.answers.filter((a) => a.grade.score >= 90).length;
  const badge = (id: string, title: string, description: string, value: number, target: number): Badge => ({
    id,
    title,
    description,
    progress: Math.min(value, target),
    target,
    unlocked: value >= target,
  });
  return [
    badge("pen", "In my own words", "Answer your first question", opts.answers.length, 1),
    badge("flame", "On a roll", "Study 3 days in a row", bestStreak(opts.answers), 3),
    badge("bulb", "It clicked", "Make a topic strong", opts.strongTopics, 1),
    badge("sprout", "Comeback", "Turn a weak topic strong", opts.recoveredTopics, 1),
    badge("lens", "Mistake hunter", "Correct Studdy 3 times", taught, 3),
    badge("target", "Sharp mind", "Score 90 or more on 5 answers", sharp, 5),
    badge("books", "Well read", "Study 3 different books", opts.materials, 3),
    badge("bolt", "Full charge", "Earn 250 XP", opts.xp, 250),
    badge("summit", "Climber", "Finish 10 levels", opts.levelsDone, 10),
  ];
}

export function greeting(name: string, t: Translate, now = new Date()): string {
  const h = now.getHours();
  const part = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const first = name.trim().split(/\s+/)[0];
  return first ? `${t(part)}, ${first}!` : `${t(part)}!`;
}
