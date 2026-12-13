import assert from "node:assert/strict";
import { test } from "node:test";
import { computeProgress, DAY, difficultyFor, isDue, masteryScore, statusFor } from "../src/lib/mastery.ts";
import { earlierQuestion, gradeFromTicks, topicsByPage } from "../src/lib/backup.ts";
import { reportMarkdown } from "../src/lib/report.ts";
import { verifyQuote, wordsAppearIn } from "../src/lib/text.ts";

const pages = [
  { n: 1, text: "Plants make glucose from carbon dioxide and water. They use light energy to do this." },
  { n: 2, text: "Organisms that make their own food in this way are called autotrophs." },
];

let asked = 0;
const answer = (score, at, questionId = `q${++asked}`) => ({ materialId: "m", topicId: "t", questionId, at, grade: { score } });

test("a quote from the material is verified and gets the right page", () => {
  const found = verifyQuote("organisms that make their own food in this way are called autotrophs", pages);
  assert.equal(found?.page, 2);
  assert.equal(found?.verified, true);
});

test("an invented quote is never marked as verified", () => {
  const found = verifyQuote("Transformers use self-attention to weigh every token in a sequence.", pages);
  assert.ok(!found?.verified);
});

test("a claim is only listed as not covered when the material really doesn't mention it", () => {
  assert.ok(wordsAppearIn("Plants use the light energy to make glucose", pages));
  assert.ok(!wordsAppearIn("Transformers weigh every token with attention", pages));
});

test("one bad answer is not enough to call a topic weak, two are", () => {
  assert.equal(statusFor([]), "new");
  assert.equal(statusFor([10]), "learning");
  assert.equal(statusFor([10, 20]), "weak");
  assert.equal(statusFor([90, 95, 10, 20]), "weak");
  assert.equal(statusFor([90, 95]), "strong");
});

test("recent answers count more than old ones", () => {
  assert.ok(masteryScore([0, 100]) > masteryScore([100, 0]));
});

test("difficulty follows the topic status", () => {
  assert.equal(difficultyFor("weak"), "easy");
  assert.equal(difficultyFor("strong"), "hard");
});

test("a weak topic comes back the next day, not the same day", () => {
  const now = Date.now();
  const [p] = computeProgress("m", ["t"], [answer(10, now - 1000), answer(20, now)]);
  assert.equal(p.status, "weak");
  assert.equal(isDue(p, now), false);
  assert.equal(isDue(p, now + DAY + 1), true);
});

test("strong takes good answers to two different questions", () => {
  const status = (answers) => computeProgress("m", ["t"], answers)[0].status;
  assert.equal(status([answer(95, 1, "a"), answer(95, 2, "a")]), "learning");
  assert.equal(status([answer(60, 1, "a"), answer(100, 2, "b")]), "learning");
  assert.equal(status([answer(90, 1, "a"), answer(90, 2, "b")]), "strong");
});

const question = (id, topicId = "t") => ({ id, materialId: "m", topicId, rubric: ["one", "two", "three"], referenceAnswer: "model answer", citation: { page: 1, quote: "q", verified: true } });

test("ticking key points gives a mark that says the learner made it", () => {
  const grade = gradeFromTicks(question("a"), [true, false, true]);
  assert.equal(grade.score, 67);
  assert.deepEqual(grade.right, ["one", "three"]);
  assert.deepEqual(grade.missing, ["two"]);
  assert.equal(grade.selfMarked, true);
});

test("without the AI an unanswered question comes back first, then the weakest, never one already used", () => {
  const all = [question("good"), question("bad"), question("new"), question("other", "x")];
  const answers = [answer(90, 1, "good"), answer(20, 2, "bad")];
  const next = (used) => earlierQuestion(all, answers, "m", "t", new Set(used))?.id;
  assert.equal(next([]), "new");
  assert.equal(next(["new"]), "bad");
  assert.equal(next(["new", "bad", "good"]), undefined);
});

test("the report lists topics, mix-ups and answers", () => {
  const t = Object.assign((text, ...v) => text.replace(/\{(\d)\}/g, (_, i) => v[i]), { locale: "en-GB" });
  const material = { id: "m", title: "Plants", topics: [{ id: "t", title: "Food" }] };
  const a = { ...answer(40, 1), question: "Why?", answer: "Because\nsoil", grade: { score: 40, right: [], missing: ["light"], notCovered: [], mixedUp: [{ said: "soil is food", material: "plants make food", citation: { page: 1, quote: "q", verified: true } }] } };
  const text = reportMarkdown(material, computeProgress("m", ["t"], [a]), [a], t, new Date(0));
  for (const part of ["# Study report: Plants", "**Food**: Learning", "soil is food", "### Why?", "40/100", "> Because soil", "- light"]) assert.ok(text.includes(part), part);
});

test("doing well before a review is due does not move the review further away", () => {
  const review = (...answers) => computeProgress("m", ["t"], answers)[0];
  const weak = [answer(10, 0), answer(20, 0)];
  assert.equal(review(...weak, answer(90, DAY / 2)).dueAt, DAY);
  assert.equal(review(...weak, answer(90, DAY)).intervalDays, 3);
  assert.equal(review(...weak, answer(90, DAY), answer(20, 2 * DAY)).intervalDays, 1);
});

test("without the AI every page still belongs to a topic", () => {
  const found = topicsByPage(Array.from({ length: 10 }, (_, i) => ({ n: i + 1, text: `Part ${i + 1}. Some text about it.` }))).topics;
  assert.equal(found[0].pageStart, 1);
  assert.equal(found.at(-1).pageEnd, 10);
  for (let i = 1; i < found.length; i++) assert.equal(found[i].pageStart, found[i - 1].pageEnd + 1);
});
