import { GOOD, STATUS_LABEL } from "./mastery.ts";
import type { AnswerRecord, Material, MixUp, TopicProgress } from "./types";

type T = { (text: string, ...values: (string | number)[]): string; locale: string };

/** Why a topic has the status it has, in plain words. */
export function reasonFor(progress: TopicProgress, scores: number[], t: T): string {
  if (!scores.length) return t("No answers yet.");
  if (scores.length === 1) return t("One answer so far. One more shows where you stand.");
  if (progress.status === "weak" && scores.slice(-2).every((s) => s < 50)) return t("Your last two answers scored {0} and {1}.", ...scores.slice(-2));
  if (progress.status === "strong") return t("Your recent answers average {0}. Strong starts at 80.", progress.score ?? 0);
  if (progress.status === "weak") return t("Your recent answers average {0}, below 50.", progress.score ?? 0);
  if ((progress.score ?? 0) >= GOOD) return t("Your recent answers average {0}. One more good answer to a different question makes it strong.", progress.score ?? 0);
  return t("Your recent answers average {0}. You need 80 for strong.", progress.score ?? 0);
}

export const bookAnswers = (material: Material, answers: AnswerRecord[]) => answers.filter((a) => a.materialId === material.id).sort((a, b) => a.at - b.at);

/** The latest things the learner mixed up, newest first. */
export function recentMixUps(answers: AnswerRecord[], max = 5): { topicId: string; mixUp: MixUp }[] {
  return [...answers]
    .reverse()
    .flatMap((a) => (a.grade.mixedUp ?? []).map((mixUp) => ({ topicId: a.topicId, mixUp })))
    .slice(0, max);
}

const line = (text: string) => text.replace(/\s+/g, " ").trim();

/** The study report as Markdown, to keep or to show a teacher. */
export function reportMarkdown(material: Material, progress: TopicProgress[], all: AnswerRecord[], t: T, now = new Date()): string {
  const answers = bookAnswers(material, all);
  const average = answers.length ? Math.round(answers.reduce((sum, a) => sum + a.grade.score, 0) / answers.length) : 0;
  const date = (at: number | Date) => new Date(at).toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
  const out = [
    `# ${t("Study report")}: ${material.title}`,
    "",
    `${date(now)} · ${t("{0} answers", answers.length)} · ${t("average {0}/100", average)}`,
    "",
    `## ${t("Topics")}`,
    "",
    ...progress.map((p) => {
      const title = material.topics.find((x) => x.id === p.topicId)?.title ?? "";
      return `- **${title}**: ${t(STATUS_LABEL[p.status])}. ${reasonFor(p, answers.filter((a) => a.topicId === p.topicId).map((a) => a.grade.score), t)}`;
    }),
  ];
  const mixUps = recentMixUps(answers, 10);
  if (mixUps.length) out.push("", `## ${t("Mixed up")}`, "", ...mixUps.map(({ mixUp: m }) => `- ${t("You said:")} ${line(m.said)}\n  ${t("Your material says:")} ${line(m.material)}`));
  if (answers.length) {
    out.push("", `## ${t("Answers")}`);
    for (const a of [...answers].reverse()) {
      out.push("", `### ${line(a.question)}`, "", `${date(a.at)} · ${a.grade.score}/100${a.grade.selfMarked ? ` (${t("marked by yourself")})` : ""}`, "", `> ${line(a.answer) || t("I don’t know")}`);
      if (a.grade.right.length) out.push("", `${t("What you got right")}:`, ...a.grade.right.map((x) => `- ${line(x)}`));
      if (a.grade.missing.length) out.push("", `${t("What was missing")}:`, ...a.grade.missing.map((x) => `- ${line(x)}`));
    }
  }
  return out.join("\n") + "\n";
}
