import { addDays, dayKey, daysBetween } from "./gamification";
import type { Translate } from "./i18n";
import type { AnswerRecord, Exam, Material, TopicProgress } from "./types";

export function sortedExams(exams: Exam[], today = dayKey(Date.now())): Exam[] {
  return [...exams].filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
}

export function daysUntil(date: string, today = dayKey(Date.now())): number {
  return daysBetween(today, date);
}

export function countdownLabel(days: number, t: Translate): string {
  if (days <= 0) return t("Today");
  if (days === 1) return t("Tomorrow");
  return t("In {0} days", days);
}

export interface PlanDay {
  date: string;
  topics: { id: string; title: string; reason: "weak" | "due" | "new" | "learning" | "final" }[];
}

/**
 * A simple day-by-day plan to the exam: weak and due topics first, then ones not yet started,
 * then ones still being learned, at most two topics a day, and a full review the day before.
 */
export function studyPlan(exam: Exam, material: Material | undefined, progress: TopicProgress[], today = dayKey(Date.now())): PlanDay[] {
  if (!material) return [];
  const total = daysUntil(exam.date, today);
  if (total < 0) return [];
  const rank = { weak: 0, new: 1, learning: 2, strong: 3 } as const;
  const queue = material.topics
    .map((t) => ({ t, p: progress.find((x) => x.topicId === t.id)! }))
    .filter(({ p }) => p && p.status !== "strong")
    .sort((a, b) => rank[a.p.status] - rank[b.p.status]);
  const studyDays = Math.max(1, total); // days before the exam (today included)
  const perDay = Math.max(1, Math.min(2, Math.ceil(queue.length / Math.max(1, studyDays - 1))));
  const days: PlanDay[] = [];
  let i = 0;
  for (let d = 0; d < studyDays; d++) {
    const date = addDays(today, d);
    const isLast = d === studyDays - 1 && total > 0;
    if (isLast) {
      days.push({ date, topics: [{ id: "final", title: "Full review of every topic", reason: "final" }] });
      continue;
    }
    const items = queue.slice(i, i + perDay).map(({ t, p }) => ({
      id: t.id,
      title: t.title,
      reason: (p.dueAt && dayKey(p.dueAt) <= date ? "due" : p.status) as PlanDay["topics"][number]["reason"],
    }));
    i += items.length;
    if (items.length) days.push({ date, topics: items });
  }
  return days;
}

export function studiedDays(answers: AnswerRecord[]): Set<string> {
  return new Set(answers.map((a) => dayKey(a.at)));
}

/* ---------------------------------------------------------------- .ics */

function icsDate(key: string) {
  return key.replace(/-/g, "");
}
function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** Calendar file with each exam (reminders a week and a day before) and daily study blocks with a reminder. */
export function buildIcs(items: { exam: Exam; plan: PlanDay[]; materialTitle?: string }[], t: Translate, studyTime = "19:00"): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const [hh, mm] = studyTime.split(":");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Understudy//Study plan//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const { exam, plan, materialTitle } of items) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:exam-${exam.id}@understudy`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(exam.date)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(exam.date, 1))}`,
      `SUMMARY:${esc(t("Exam: {0}", exam.title))}`,
      `DESCRIPTION:${esc(materialTitle ? `${materialTitle}. ${t("Good luck!")}` : t("Good luck!"))}`,
      "BEGIN:VALARM",
      "TRIGGER:-P7D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(t("{0} is in one week", exam.title))}`,
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(t("{0} is tomorrow", exam.title))}`,
      "END:VALARM",
      "END:VEVENT",
    );
    for (const day of plan) {
      const start = `${icsDate(day.date)}T${hh}${mm}00`;
      const endMin = Number(mm) + 30;
      const end = `${icsDate(day.date)}T${String(Number(hh) + Math.floor(endMin / 60)).padStart(2, "0")}${String(endMin % 60).padStart(2, "0")}00`;
      lines.push(
        "BEGIN:VEVENT",
        `UID:study-${exam.id}-${day.date}@understudy`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${start}`,
        `DTEND:${end}`,
        `SUMMARY:${esc(t("Study: {0}", day.topics.map((x) => t(x.title)).join(", ")))}`,
        `DESCRIPTION:${esc(t("Practise in Understudy for {0}.", exam.title))}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT15M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${esc(t("Time to study"))}`,
        "END:VALARM",
        "END:VEVENT",
      );
    }
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
