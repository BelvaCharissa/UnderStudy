import type { AnswerRecord, Difficulty, TopicProgress, TopicStatus } from "./types";

export const DAY = 24 * 60 * 60 * 1000;
/** A score from here up counts as a good answer. */
export const GOOD = 80;
export const SPACED_INTERVALS = [1, 3, 7] as const;

/** Weighted average of the last five scores, newest weighs most. */
export function masteryScore(scores: number[]): number | null {
  const last = scores.slice(-5);
  if (!last.length) return null;
  let sum = 0,
    w = 0;
  last.forEach((s, i) => {
    sum += s * (i + 1);
    w += i + 1;
  });
  return Math.round(sum / w);
}

export function statusFor(scores: number[]): TopicStatus {
  const m = masteryScore(scores);
  if (m === null) return "new";
  // One answer is not enough evidence either way.
  if (scores.length === 1) return "learning";
  const lastTwo = scores.slice(-2);
  // Two misses in a row (< 50) make a topic weak right away, whatever the average.
  if (lastTwo.length === 2 && lastTwo.every((s) => s < 50)) return "weak";
  if (m < 50) return "weak";
  if (m < GOOD) return "learning";
  return "strong";
}

/** Rebuild progress for every topic of a material from its answer history (pure, deterministic). */
export function computeProgress(materialId: string, topicIds: string[], answers: AnswerRecord[]): TopicProgress[] {
  return topicIds.map((topicId) => {
    const hist = answers.filter((a) => a.materialId === materialId && a.topicId === topicId).sort((a, b) => a.at - b.at);
    const scores: number[] = [];
    let everWeak = false;
    let interval: number | null = null;
    let dueAt: number | null = null;
    let lastAt: number | null = null;
    // Walk sessions: answers on the same topic within 2 hours count as one practice.
    let sessionScores: number[] = [];
    let sessionStart = 0;
    const closeSession = () => {
      if (!sessionScores.length || lastAt === null) return;
      const avg = sessionScores.reduce((a, b) => a + b, 0) / sessionScores.length;
      sessionScores = [];
      if (!everWeak) return;
      if (avg < 70 || interval === null) interval = SPACED_INTERVALS[0];
      // Doing well before the review is due does not show it will be remembered later, so the date stays.
      else if (dueAt !== null && sessionStart < dueAt) return;
      else interval = SPACED_INTERVALS[Math.min(SPACED_INTERVALS.indexOf(interval as 1 | 3 | 7) + 1, SPACED_INTERVALS.length - 1)];
      dueAt = lastAt + interval * DAY;
    };
    for (const a of hist) {
      if (sessionScores.length && a.at - sessionStart > 2 * 60 * 60 * 1000) closeSession();
      if (!sessionScores.length) sessionStart = a.at;
      scores.push(a.grade.score);
      sessionScores.push(a.grade.score);
      lastAt = a.at;
      if (statusFor(scores) === "weak") everWeak = true;
    }
    closeSession();
    // One lucky answer is not mastery: strong takes good answers to two different questions.
    const goodQuestions = new Set(hist.filter((a) => a.grade.score >= GOOD).map((a) => a.questionId));
    const status = statusFor(scores);
    return {
      topicId,
      materialId,
      score: masteryScore(scores),
      status: status === "strong" && goodQuestions.size < 2 ? "learning" : status,
      attempts: scores.length,
      everWeak,
      intervalDays: interval,
      dueAt,
      lastAt,
    };
  });
}

export function difficultyFor(status: TopicStatus): Difficulty {
  if (status === "weak") return "easy";
  if (status === "strong") return "hard";
  return "medium";
}

export function isDue(p: TopicProgress, now = Date.now()): boolean {
  return p.dueAt !== null && p.dueAt <= now;
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

export const STATUS_LABEL: Record<TopicStatus, string> = {
  new: "Not started",
  weak: "Weak",
  learning: "Learning",
  strong: "Strong",
};
