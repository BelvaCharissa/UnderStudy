import { splitSentences } from "./text.ts";
import type { AnswerRecord, Grade, Page, Question, Topic } from "./types";

/**
 * What the app does when the AI can't answer: the learner keeps studying with what is already there.
 * Nothing in here calls a model.
 */

/** A mark from the key points the learner ticked as covered by their own answer. */
export function gradeFromTicks(question: Pick<Question, "rubric" | "referenceAnswer" | "citation">, ticked: boolean[]): Grade {
  const right = question.rubric.filter((_, i) => ticked[i]);
  return {
    score: question.rubric.length ? Math.round((right.length / question.rubric.length) * 100) : 0,
    right,
    missing: question.rubric.filter((_, i) => !ticked[i]),
    notCovered: [],
    explanation: question.referenceAnswer,
    citation: question.citation,
    selfMarked: true,
  };
}

/** An earlier question on this topic to ask again: never answered ones first, then the lowest score. */
export function earlierQuestion(questions: Question[], answers: AnswerRecord[], materialId: string, topicId: string, used: Set<string>): Question | undefined {
  const lastScore = new Map(answers.map((a) => [a.questionId, a.grade.score]));
  return questions
    .filter((q) => q.materialId === materialId && q.topicId === topicId && !used.has(q.id))
    .sort((a, b) => (lastScore.get(a.id) ?? -1) - (lastScore.get(b.id) ?? -1))[0];
}

function firstLine(text: string): string {
  const line = text.split(/\n|(?<=[.!?])\s/)[0]?.trim() ?? "Section";
  return line.length > 48 ? line.slice(0, 45).trimEnd() + "…" : line;
}

/** Topics by page, named after the first line of each part. */
export function topicsByPage(pages: Page[]): { title: string; topics: Omit<Topic, "id">[] } {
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
