"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aiMissing, api, ApiError } from "@/lib/api";
import { useMaterial, useProgress } from "@/lib/hooks";
import { addAnswer, addSession, getState, rememberQuestions, uid, updateGrade, useStore } from "@/lib/store";
import { earlierQuestion, gradeFromTicks } from "@/lib/backup";
import { levelInfo, SESSION_BONUS, totalXp, xpForAnswer } from "@/lib/gamification";
import { LESSONS_PER_TOPIC, lessonsDone, QUESTIONS_PER_LESSON } from "@/lib/path";
import type { SessionRecord } from "@/lib/types";
import { computeProgress, DIFFICULTY_LABEL, difficultyFor, isDue, STATUS_LABEL } from "@/lib/mastery";
import { QUESTION_TYPES, QUESTION_TYPE_LABEL, type Grade, type Material, type Question, type TopicProgress, type TopicStatus } from "@/lib/types";
import { speak, stopSpeaking, useDictation } from "@/lib/speech";
import { getLanguage } from "@/lib/languages";
import { LanguagePicker, Loading } from "@/components/shell";
import { Mascot } from "@/components/mascot";
import { QuoteCard } from "@/components/source";
import { MissedPoint, MixUps, QuoteLine, SecondLook, SelfMark } from "@/components/feedback";
import { Button, Card, LinkButton, ProgressBar, ScoreRing, StatusChip, cx } from "@/components/ui";
import {
  IconAlert,
  IconArrowRight,
  IconCheckCircle,
  IconClose,
  IconMic,
  IconMinusCircle,
  IconRefresh,
  IconSkip,
  IconSpeaker,
  IconTarget,
} from "@/components/icons";
import { playSound } from "@/lib/sound";
import { useT } from "@/lib/i18n";

type Mode = "all" | "weak" | "topic" | "due" | "lesson" | "review" | "final";
type Phase = "loading" | "answer" | "grading" | "self" | "feedback" | "done" | "error" | "empty";

interface Result {
  /** id of the saved answer */
  id: string;
  /** the topic's status before this answer */
  from: TopicStatus;
  question: Question;
  answer: string;
  grade: Grade;
  skipped: boolean;
}

interface Change {
  topicId: string;
  title: string;
  from: TopicStatus;
  to: TopicStatus;
}

const PRIORITY: Record<TopicStatus, number> = { weak: 0, new: 1, learning: 2, strong: 3 };

function planSlots(material: Material, progress: TopicProgress[], mode: Mode, topicId: string | null, topicList: string[]): string[] {
  const byId = new Map(progress.map((p) => [p.topicId, p]));
  const known = new Set(material.topics.map((t) => t.id));
  if ((mode === "topic" || mode === "lesson") && topicId && known.has(topicId)) return Array(QUESTIONS_PER_LESSON).fill(topicId);
  if (mode === "review") {
    const ts = topicList.filter((t) => known.has(t));
    // weakest first, then round-robin so every topic of the unit gets a question
    ts.sort((a, b) => PRIORITY[byId.get(a)?.status ?? "new"] - PRIORITY[byId.get(b)?.status ?? "new"]);
    return [...ts, ...ts].slice(0, 6);
  }
  if (mode === "final") {
    return [...material.topics]
      .sort((a, b) => PRIORITY[byId.get(a.id)?.status ?? "new"] - PRIORITY[byId.get(b.id)?.status ?? "new"])
      .map((t) => t.id)
      .slice(0, 8);
  }
  let topics: string[];
  if (mode === "weak") topics = progress.filter((p) => p.status === "weak").map((p) => p.topicId).slice(0, 3);
  else if (mode === "due") topics = progress.filter((p) => isDue(p)).map((p) => p.topicId).slice(0, 3);
  else
    topics = [...material.topics]
      .sort((a, b) => PRIORITY[byId.get(a.id)?.status ?? "new"] - PRIORITY[byId.get(b.id)?.status ?? "new"])
      .map((t) => t.id)
      .slice(0, 3);
  // Two questions in a row per topic, so one session can clearly move a topic's status.
  return topics.flatMap((t) => [t, t]).slice(0, mode === "all" ? 5 : 6);
}

export function PracticeView() {
  const t = useT();
  const params = useSearchParams();
  const id = params.get("id");
  const mode = (params.get("mode") as Mode) || "all";
  const topicParam = params.get("topic");
  const topicList = useMemo(() => (params.get("topics") ?? "").split(",").filter(Boolean), [params]);
  const ready = useStore((s) => s.ready);
  const material = useMaterial(id);
  if (!ready) return <Loading label={t("Getting your questions ready")} />;
  if (!material)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <Mascot mood="hmm" size={110} />
        <p className="t-title">{t("We can’t find that material")}</p>
        <LinkButton href="/home">{t("Back home")}</LinkButton>
      </div>
    );
  return <Session key={`${material.id}-${mode}-${topicParam}-${params.get("r")}`} material={material} mode={mode} topicParam={topicParam} topicList={topicList} />;
}

function Session({ material, mode, topicParam, topicList }: { material: Material; mode: Mode; topicParam: string | null; topicList: string[] }) {
  const t = useT();
  const language = useStore((s) => s.settings.language);
  const readAloud = useStore((s) => s.settings.readAloud);
  const progress = useProgress(material);
  const [slots] = useState(() => planSlots(material, progress, mode, topicParam, topicList));
  const [startXp] = useState(() => {
    const st = getState();
    return totalXp(st.answers, st.sessions);
  });
  const [lessonNumber] = useState(() =>
    (mode === "lesson" || mode === "topic") && topicParam ? Math.min(lessonsDone(material.id, topicParam, getState().sessions) + 1, LESSONS_PER_TOPIC) : 0,
  );
  const [questions, setQuestions] = useState<(Question | undefined)[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(slots.length ? "loading" : "empty");
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [lastChange, setLastChange] = useState<Change | null>(null);
  const [demo, setDemo] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const used = useRef(new Set<string>());
  const inflight = useRef(new Map<number, Promise<void>>());
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const dict = useDictation(language, (t) => setAnswer((v) => (v ? v + " " : "") + t));

  const topicOf = useCallback((tid: string) => material.topics.find((t) => t.id === tid)!, [material]);

  /** Fetch the question for one slot, choosing difficulty from the topic's mastery right now (adaptive). */
  const fetchSlot = useCallback(
    (i: number): Promise<void> => {
      if (i >= slots.length) return Promise.resolve();
      const existing = inflight.current.get(i);
      if (existing) return existing;
      const tid = slots[i];
      const topic = topicOf(tid);
      const st = getState();
      const prog = computeProgress(material.id, [tid], st.answers)[0];
      const difficulty = difficultyFor(prog.status);
      const pages = material.pages.filter((p) => p.n >= topic.pageStart && p.n <= topic.pageEnd && p.text.trim());
      const usable = pages.length ? pages : material.pages.slice(0, 3);
      const previous = st.questions.filter((q) => q.materialId === material.id && q.topicId === tid).map((q) => q.prompt);
      const type = QUESTION_TYPES[(i + previous.length) % QUESTION_TYPES.length];
      const lang = st.settings.language;
      const p = api
        .questions({
          topic: { title: topic.title, summary: topic.summary },
          pages: usable,
          language: lang,
          difficulty,
          count: 1,
          types: [type],
          avoid: previous.slice(-12).map((x) => x.slice(0, 600)),
        })
        .then(async (r) => {
          const q = r.data[0];
          if (!q) throw new ApiError(t("We couldn't make a question from this part of your material."), 500);
          const question: Question = { ...q, id: uid("q_"), materialId: material.id, topicId: tid, difficulty, language: lang };
          if (r.demo) setDemo(true);
          await rememberQuestions([question]);
          return question;
        })
        .catch((e) => {
          // The AI is busy or the learner is offline: ask an earlier question on this topic again.
          const now = getState();
          const again = earlierQuestion(now.questions, now.answers, material.id, tid, used.current);
          if (!again) throw e;
          setNotice(t("Studdy is busy right now, so some questions are ones you have seen before."));
          return again;
        })
        .then((question) => {
          used.current.add(question.id);
          setQuestions((qs) => {
            const next = [...qs];
            next[i] = question;
            return next;
          });
        })
        .catch((e) => {
          inflight.current.delete(i);
          throw e;
        });
      inflight.current.set(i, p);
      return p;
    },
    [slots, material, topicOf, t],
  );

  const load = useCallback(
    async (i: number) => {
      setError(null);
      if (!questions[i]) setPhase("loading");
      try {
        await fetchSlot(i);
        setPhase("answer");
      } catch (e) {
        setError(e instanceof ApiError ? t(e.message) : t("We couldn't load the next question."));
        setPhase("error");
      }
    },
    [fetchSlot, questions, t],
  );

  // First question
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start loading the first question on mount
    if (slots.length) load(0);
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = questions[index];

  /** Replace a question that is unclear or wrong. The old one stays if a new one can't be written. */
  async function swap() {
    if (swapping || phase !== "answer") return;
    setSwapping(true);
    setError(null);
    stopSpeaking();
    inflight.current.delete(index);
    try {
      await fetchSlot(index);
      setAnswer("");
    } catch (e) {
      setError(e instanceof ApiError ? t(e.message) : t("We couldn't load the next question."));
    } finally {
      setSwapping(false);
    }
  }

  // Read the question aloud when it appears, if the learner turned that on.
  useEffect(() => {
    if (phase === "answer" && current && readAloud) speak(current.prompt, current.language);
    if (phase === "answer") answerRef.current?.focus();
  }, [phase, current, readAloud]);

  // Language switch mid-session: translate the visible question (and feedback) instead of starting over.
  // Holds the language being fetched, so switching again (or back) while waiting can never leave it stuck.
  const [target, setTarget] = useState<string | null>(null);
  const translating = target === language && current?.language !== language;
  useEffect(() => {
    if (!current || current.language === language) return;
    let cancelled = false;
    (async () => {
      setTarget(language);
      try {
        const last = results[results.length - 1];
        const showingFeedback = phase === "feedback" && last?.question.id === current.id;
        const texts = [current.prompt, current.referenceAnswer, ...current.rubric];
        const fb = showingFeedback ? [last.grade.explanation, ...last.grade.right, ...last.grade.missing, ...last.grade.notCovered, ...(last.grade.mixedUp ?? []).flatMap((m) => [m.said, m.material]), ...(last.grade.secondLook ? [last.grade.secondLook.note] : [])] : [];
        const r = await api.translate({ texts: [...texts, ...fb], language });
        if (cancelled) return;
        const out = r.data;
        const q: Question = {
          ...current,
          prompt: out[0],
          referenceAnswer: out[1],
          rubric: out.slice(2, 2 + current.rubric.length),
          language,
        };
        setQuestions((qs) => qs.map((x) => (x?.id === q.id ? q : x)));
        if (showingFeedback) {
          let k = texts.length;
          const g = last.grade;
          const take = (n: number) => out.slice(k, (k += n));
          const explanation = take(1)[0];
          const grade: Grade = {
            ...g,
            explanation,
            right: take(g.right.length),
            missing: take(g.missing.length),
            notCovered: take(g.notCovered.length),
            mixedUp: g.mixedUp?.map((m) => {
              const [said, material] = take(2);
              return { ...m, said, material };
            }),
            secondLook: g.secondLook && { ...g.secondLook, note: take(1)[0] },
          };
          setResults((rs) => rs.map((x, j) => (j === rs.length - 1 ? { ...x, question: q, grade } : x)));
        }
      } catch {
        /* keep the original language if translation fails */
      } finally {
        if (!cancelled) setTarget(null);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, current?.id, current?.language]);

  /** Notes a topic that moved, e.g. from Learning to Weak, and keeps one line per topic for the summary. */
  function noteChange(topicId: string, from: TopicStatus, to: TopicStatus) {
    const c: Change = { topicId, title: topicOf(topicId).title, from, to };
    setLastChange(from === to ? null : c);
    setChanges((cs) => {
      const merged = { ...c, from: cs.find((x) => x.topicId === topicId)?.from ?? from };
      const rest = cs.filter((x) => x.topicId !== topicId);
      return merged.from === merged.to ? rest : [...rest, merged];
    });
  }

  const statusNow = (topicId: string) => computeProgress(material.id, [topicId], getState().answers)[0].status;

  /** Saves a marked answer and shows the feedback. */
  async function finish(question: Question, text: string, grade: Grade, skipped: boolean) {
    const id = uid("a_");
    const from = statusNow(question.topicId);
    await addAnswer({ id, materialId: material.id, topicId: question.topicId, questionId: question.id, question: question.prompt, type: question.type, answer: text, grade, at: Date.now() });
    noteChange(question.topicId, from, statusNow(question.topicId));
    setResults((rs) => [...rs, { id, from, question, answer: text, grade, skipped }]);
    setError(null);
    setPhase("feedback");
    // Prefetch the next question now, with difficulty based on the updated mastery.
    fetchSlot(index + 1).catch(() => {});
  }

  /** Mark the same answer again with the learner's reason. The new mark only counts when it is higher. */
  async function secondLook(result: Result, reason: string) {
    const { question, answer: text, grade: first } = result;
    const r = await api.secondLook({
      question: { prompt: question.prompt, type: question.type, referenceAnswer: question.referenceAnswer, rubric: question.rubric },
      answer: text,
      reason,
      pages: material.pages.filter((p) => p.text.trim()),
      language: question.language,
    });
    const better = r.data.grade.score > first.score;
    const grade: Grade = { ...(better ? r.data.grade : first), secondLook: { from: first.score, note: r.data.note } };
    await updateGrade(result.id, grade);
    if (better) noteChange(question.topicId, result.from, statusNow(question.topicId));
    setResults((rs) => rs.map((x) => (x.id === result.id ? { ...x, grade } : x)));
  }

  async function submit(skipped = false) {
    if (!current || swapping || (phase !== "answer" && phase !== "self")) return;
    dict.stop();
    stopSpeaking();
    const text = skipped ? "" : answer.trim();
    if (!skipped && text.length < 3) return;
    setPhase("grading");
    let grade: Grade;
    if (skipped) {
      grade = {
        score: 0,
        right: [],
        missing: current.rubric,
        notCovered: [],
        explanation: current.referenceAnswer,
        citation: current.citation,
      };
    } else {
      try {
        // The whole material, so a correct point from another section is never called "not in your material".
        const pages = material.pages.filter((p) => p.text.trim());
        const r = await api.grade({
          question: { prompt: current.prompt, type: current.type, referenceAnswer: current.referenceAnswer, rubric: current.rubric },
          answer: text,
          pages,
          language: current.language,
        });
        grade = r.data;
        if (r.demo) setDemo(true);
      } catch (e) {
        setError(e instanceof ApiError ? t(e.message) : t("We couldn't mark your answer."));
        // Busy or offline: let the learner mark it. Anything else (such as a log-in problem) is shown as it is.
        setPhase(aiMissing(e) && current.rubric.length ? "self" : "answer");
        return;
      }
    }
    await finish(current, text, grade, skipped);
  }

  function next() {
    setAnswer("");
    setLastChange(null);
    if (index + 1 >= slots.length) {
      const answered = results.length;
      const avg = answered ? Math.round(results.reduce((a, r) => a + r.grade.score, 0) / answered) : 0;
      const kind: SessionRecord["kind"] =
        mode === "review" ? "review" : mode === "final" ? "final" : mode === "weak" ? "weak" : mode === "due" ? "due" : "lesson";
      addSession({
        id: uid("s_"),
        materialId: material.id,
        topicIds: [...new Set(slots)],
        kind,
        answers: answered,
        averageScore: avg,
        xp: results.reduce((a, r) => a + xpForAnswer(r.grade.score), 0) + SESSION_BONUS,
        at: Date.now(),
      });
      playSound(kind === "final" ? "course" : "lesson");
      setPhase("done");
      return;
    }
    setIndex(index + 1);
    load(index + 1);
  }

  if (phase === "empty")
    return (
      <Frame material={material} progressValue={0}>
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <Mascot pose="trophy" size={190} />
          <p className="t-title">{mode === "weak" ? t("No weak topics right now") : t("Nothing due right now")}</p>
          <p className="text-ink-soft">{t("Nice. Practise everything to keep it that way.")}</p>
          <LinkButton href={`/practice?id=${material.id}&mode=all`}>{t("Practise all topics")}</LinkButton>
        </div>
      </Frame>
    );

  if (phase === "done") return <Summary material={material} results={results} changes={changes} startXp={startXp} mode={mode} lessonNumber={lessonNumber} />;

  const last = results[results.length - 1];
  const showFeedback = phase === "feedback" && last && last.question.id === current?.id;
  const topic = current ? topicOf(current.topicId) : topicOf(slots[index]);

  return (
    <Frame material={material} progressValue={((index + (showFeedback ? 1 : 0)) / slots.length) * 100} counter={`${Math.min(index + 1, slots.length)} / ${slots.length}`}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {demo && (
            <p className="mb-4 rounded-2xl bg-sun-soft px-4 py-2 text-sm font-semibold">
              {t("Demo mode: questions and marks are simulated because no AI key is configured.")}
            </p>
          )}

          {notice && (
            <p role="status" className="mb-4 rounded-2xl bg-sun-soft px-4 py-2 text-sm font-semibold">
              {notice}
            </p>
          )}

          {(phase === "loading" || !current) && phase !== "error" && (
            <Card className="flex flex-col items-center gap-3 py-14 text-center" role="status">
              <Mascot cycle={["think", "run"]} size={170} />
              <p className="t-title">{t("Writing a question about “{0}”…", topic.title)}</p>
              <p className="text-sm text-ink-soft">{t("Using only {0} {1}–{2} of your material", material.kind === "pdf" || material.kind === "sample" ? "p." : "§", topic.pageStart, topic.pageEnd)}</p>
            </Card>
          )}

          {phase === "error" && (
            <Card className="flex flex-col items-center gap-4 py-12 text-center" role="alert">
              <Mascot mood="hmm" size={100} />
              <p className="t-title">{error}</p>
              <Button onClick={() => load(index)}>
                <IconRefresh size={20} />{" "}{t("Try again")}
              </Button>
            </Card>
          )}

          {current && (phase === "answer" || phase === "grading" || phase === "self" || showFeedback) && (
            <div className="space-y-4 animate-rise" key={current.id}>
              <Card className="p-6">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-grape-soft px-3 py-1 text-sm font-bold text-grape-deep">{t(QUESTION_TYPE_LABEL[current.type])}</span>
                  <span className="rounded-full bg-ink/5 px-3 py-1 text-sm font-bold text-ink-soft">{topic.title}</span>
                  <span className="rounded-full bg-ink/5 px-3 py-1 text-sm font-bold text-ink-soft">{t(DIFFICULTY_LABEL[current.difficulty])}</span>
                  {translating && <span className="text-sm font-bold text-sky-deep">{t("Translating…")}</span>}
                </div>
                <div className="flex items-start gap-3">
                  <h1 className="prose-read flex-1 font-display text-[1.45rem] font-semibold leading-snug sm:text-2xl" lang={current.language}>
                    {current.prompt}
                  </h1>
                  <button
                    onClick={() => speak(current.prompt, current.language)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/5 hover:bg-ink/10"
                    aria-label={t("Read the question aloud")}
                  >
                    <IconSpeaker size={20} />
                  </button>
                </div>
                {phase === "answer" && !demo && (
                  <button
                    onClick={swap}
                    disabled={swapping}
                    className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink/5 px-4 text-sm font-bold text-ink-soft transition hover:bg-ink/10 hover:text-ink disabled:opacity-60"
                  >
                    <IconRefresh size={16} className={swapping ? "animate-spin" : undefined} /> {swapping ? t("Writing another question…") : t("Not a good question? Swap it")}
                  </button>
                )}
              </Card>

              {phase === "self" ? (
                <SelfMark question={current} answer={answer.trim()} material={material} onSave={(ticked) => finish(current, answer.trim(), gradeFromTicks(current, ticked), false)} onRetry={() => submit()} />
              ) : !showFeedback ? (
                <Card className="p-4 sm:p-5">
                  <label htmlFor="answer" className="mb-2 block font-bold">
                    {t("Your answer, in your own words")}
                  </label>
                  <textarea
                    id="answer"
                    ref={answerRef}
                    value={dict.listening && dict.interim ? `${answer} ${dict.interim}` : answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
                    }}
                    disabled={phase === "grading"}
                    rows={6}
                    placeholder={t("Type or speak your answer in {0}…", getLanguage(current.language).native)}
                    className="prose-read w-full resize-y field p-4 text-[1.05rem] leading-relaxed"
                  />
                  {dict.error && <p className="mt-2 text-sm font-semibold text-cherry-deep">{t(dict.error)}</p>}
                  {error && phase === "answer" && (
                    <p role="alert" className="mt-2 flex items-center gap-2 text-sm font-semibold text-cherry-deep">
                      <IconAlert size={16} /> {error}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {dict.supported && (
                      <Button
                        type="button"
                        tone={dict.listening ? "cherry" : "white"}
                        onClick={dict.listening ? dict.stop : dict.start}
                        aria-pressed={dict.listening}
                        disabled={phase === "grading"}
                      >
                        <IconMic size={20} /> {dict.listening ? t("Stop") : t("Speak")}
                      </Button>
                    )}
                    <Button tone="ghost" onClick={() => submit(true)} disabled={phase === "grading" || swapping}>
                      <IconSkip size={18} />{" "}{t("I don’t know")}
                    </Button>
                    <Button className="ml-auto" tone="leaf" onClick={() => submit()} disabled={phase === "grading" || swapping || answer.trim().length < 3}>
                      {phase === "grading" ? t("Checking against your material…") : t("Check my answer")}
                    </Button>
                  </div>
                </Card>
              ) : (
                <Feedback material={material} result={last} onSecondLook={(reason) => secondLook(last, reason)} change={lastChange} onNext={next} isLast={index + 1 >= slots.length} />
              )}
            </div>
          )}
        </div>

        <TopicPanel material={material} focusTopicId={current?.topicId ?? slots[index]} changes={changes} />
      </div>
    </Frame>
  );
}

function Frame({ material, progressValue, counter, children }: { material: Material; progressValue: number; counter?: string; children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="min-h-dvh">
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            href={`/material?id=${material.id}`}
            aria-label={t("End practice and go back")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-[var(--shadow-soft)] transition hover:bg-paper active:scale-90"
          >
            <IconClose />
          </Link>
          <div className="flex-1">
            <ProgressBar value={progressValue} tone="bg-leaf" label={t("Session progress")} />
          </div>
          {counter && <span className="hidden w-12 text-right font-display font-bold text-ink-soft sm:block">{counter}</span>}
          <LanguagePicker compact />
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">{children}</div>
    </div>
  );
}

/** The topic title in the language on screen now, not the one used when the answer was marked. */
const titleOf = (material: Material, change: Change) => material.topics.find((x) => x.id === change.topicId)?.title ?? change.title;

function Feedback({ material, result, change, onNext, onSecondLook, isLast }: { material: Material; result: Result; change: Change | null; onNext: () => void; onSecondLook: (reason: string) => Promise<void>; isLast: boolean }) {
  const t = useT();
  const { grade } = result;
  const s = grade.score;
  const mood = s >= 80 ? "cheer" : s >= 50 ? "happy" : "hmm";
  const headline = result.skipped ? t("Here's what your material says") : s >= 80 ? t("Great answer!") : s >= 50 ? t("Good start — a few gaps") : t("Not quite yet");
  const tone = s >= 80 ? "bg-leaf-soft" : s >= 50 ? "bg-sky-soft" : "bg-cherry-soft";
  const nextBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => nextBtn.current?.focus(), []);

  return (
    <div className="space-y-4" aria-live="polite">
      <Card className={cx("flex flex-col gap-5 p-6 sm:flex-row sm:items-center animate-pop", tone)}>
        <div className="flex items-center gap-4">
          <ScoreRing score={s} />
          <Mascot mood={mood} size={110} className="sm:hidden" />
        </div>
        <div className="flex-1">
          <p className="t-title">{headline}</p>
          <p className="prose-read mt-1 leading-relaxed">{grade.explanation}</p>
        </div>
        <Mascot pose={s >= 80 ? "trophy" : s >= 50 ? "hero" : "dizzy"} size={150} className="max-sm:hidden" />
      </Card>

      {change && (
        <div className={cx("flex items-center gap-3 rounded-2xl p-4 font-semibold animate-rise", change.to === "weak" ? "bg-cherry-soft" : "bg-leaf-soft")} role="status">
          {change.to === "weak" ? <IconTarget className="shrink-0 text-cherry-deep" /> : <IconCheckCircle className="shrink-0 text-leaf-deep" />}
          <span>
            {t("“{0}” moved from {1} to {2}.", titleOf(material, change), t(STATUS_LABEL[change.from]), t(STATUS_LABEL[change.to]))}
            {change.to === "weak" ? t(" It's now on your weak list, and we'll bring it back tomorrow.") : ""}
          </span>
        </div>
      )}

      <div className={cx("grid gap-4", grade.right.length > 0 && grade.missing.length > 0 && "md:grid-cols-2")}>
        {grade.right.length > 0 && (
          <Card>
            <p className="mb-2 flex items-center gap-2 t-head text-leaf-deep">
              <IconCheckCircle />{" "}{t("What you got right")}
            </p>
            <ul className="space-y-1.5">
              {grade.right.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-leaf" aria-hidden="true" />
                  <span>
                    {r}
                    <QuoteLine citation={grade.proof?.right[i]} material={material} />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {grade.missing.length > 0 && (
          <Card>
            <p className="mb-2 flex items-center gap-2 t-head text-cherry-deep">
              <IconAlert /> {result.skipped ? t("Key points") : t("What was missing")}
            </p>
            <ul className="space-y-3">
              {grade.missing.map((r, i) => (
                <MissedPoint key={`${i}-${result.question.language}`} point={r} proof={grade.proof?.missing[i]} question={result.question} answer={result.answer} material={material} />
              ))}
            </ul>
          </Card>
        )}
      </div>

      <MixUps items={grade.mixedUp ?? []} material={material} />

      {grade.notCovered.length > 0 && (
        <Card className="bg-grape-soft">
          <p className="mb-1 flex items-center gap-2 font-bold">
            <IconMinusCircle className="text-grape-deep" />{" "}{t("Not in your material, so not counted")}
          </p>
          <ul className="list-inside list-disc text-sm">
            {grade.notCovered.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </Card>
      )}

      <QuoteCard citation={grade.citation} material={material} />

      {result.answer && (
        <details className="rounded-2xl bg-white p-4 shadow-[var(--shadow-soft)]">
          <summary className="cursor-pointer font-bold">{t("Compare with a model answer")}</summary>
          <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
            <div className="rounded-xl bg-paper p-3">
              <p className="mb-1 font-bold text-ink-soft">{t("You wrote")}</p>
              <p className="whitespace-pre-wrap">{result.answer}</p>
            </div>
            <div className="rounded-xl bg-leaf-soft p-3">
              <p className="mb-1 font-bold text-ink-soft">{t("From your material")}</p>
              <p>{result.question.referenceAnswer}</p>
            </div>
          </div>
        </details>
      )}

      {!result.skipped && !grade.selfMarked && (grade.score < 100 || grade.secondLook) && <SecondLook grade={grade} onAsk={onSecondLook} />}

      <div className="sticky bottom-3 flex justify-end lg:static">
        <Button ref={nextBtn} size="lg" onClick={onNext} className="w-full sm:w-auto">
          {isLast ? t("See my results") : t("Next question")} <IconArrowRight size={22} />
        </Button>
      </div>
    </div>
  );
}

function TopicPanel({ material, focusTopicId, changes }: { material: Material; focusTopicId?: string; changes: Change[] }) {
  const t = useT();
  const progress = useProgress(material);
  const weak = progress.filter((p) => p.status === "weak");
  const [open, setOpen] = useState(false);
  const changed = new Set(changes.map((c) => c.topicId));

  const list = (
    <ul className="space-y-2">
      {material.topics.map((t) => {
        const p = progress.find((x) => x.topicId === t.id)!;
        return (
          <li
            key={t.id}
            className={cx(
              "rounded-2xl p-3 transition",
              t.id === focusTopicId ? "bg-brand-soft" : "",
              changed.has(t.id) && "ring-2 ring-grape",
            )}
          >
            <p className="text-sm font-bold leading-snug">{t.title}</p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <StatusChip status={p.status} />
              {p.score !== null && <span className="text-xs font-bold text-ink-soft">{p.score}/100</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <aside className="hidden lg:block" aria-label={t("Your topics, updated live")}>
        <Card className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto p-4">
          <p className="t-head">{t("Your topics")}</p>
          <p className="mb-3 text-sm text-ink-soft">{t("{0} · updates as you answer", weak.length ? t("{0} weak right now", weak.length) : t("No weak topics right now"))}</p>
          {list}
        </Card>
      </aside>
      <div className="order-first lg:hidden">
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3 font-bold shadow-[var(--shadow-soft)]"
        >
          <span className="flex items-center gap-2">
            <IconTarget size={20} className={weak.length ? "text-cherry-deep" : "text-ink-soft"} />
            {weak.length ? t("Weak topics: {0}", weak.length) : t("Your topics")}
          </span>
          <span className="text-sm text-ink-soft">{open ? t("Hide") : t("Show")}</span>
        </button>
        {open && <div className="mt-2 rounded-2xl bg-white p-3 shadow-[var(--shadow-soft)]">{list}</div>}
      </div>
    </>
  );
}

function Summary({
  material,
  results,
  changes,
  startXp,
  mode,
  lessonNumber,
}: {
  material: Material;
  results: Result[];
  changes: Change[];
  startXp: number;
  mode: Mode;
  lessonNumber: number;
}) {
  const t = useT();
  const progress = useProgress(material);
  const answers = useStore((s) => s.answers);
  const sessions = useStore((s) => s.sessions);
  const [stamp] = useState(() => Date.now());
  const avg = results.length ? Math.round(results.reduce((a, r) => a + r.grade.score, 0) / results.length) : 0;
  const weak = progress.filter((p) => p.status === "weak");
  const earned = results.reduce((a, r) => a + xpForAnswer(r.grade.score), 0) + SESSION_BONUS;
  const nowXp = totalXp(answers, sessions);
  const before = levelInfo(startXp);
  const after = levelInfo(nowXp);
  const levelUp = after.level > before.level;
  const byTopic = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const r of results) m.set(r.question.topicId, [...(m.get(r.question.topicId) ?? []), r.grade.score]);
    return m;
  }, [results]);
  const heading =
    mode === "final" ? t("Final check complete!") : mode === "review" ? t("Unit review complete!") : lessonNumber ? t("Lesson {0} complete!", lessonNumber) : t("Session complete!");

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 px-4 py-8 sm:px-6 md:grid-cols-2">
      <div className="flex flex-col items-center gap-3 card p-6 text-center animate-pop md:col-span-2">
        <Mascot pose={avg >= 80 ? "trophy" : avg >= 50 ? "jump" : "hero"} size={210} priority />
        <h1 className="t-large">{heading}</h1>
        <p className="text-ink-soft">
          {avg >= 80 ? t("You really understand this.") : avg >= 50 ? t("Solid progress.") : t("Good effort — now we know what to work on.")}
        </p>
        <div className="mt-1 grid w-full max-w-md grid-cols-3 gap-2">
          <SummaryStat label={t("XP earned")} value={`+${earned}`} tone="border-sun bg-sun-soft" />
          <SummaryStat label={t("Average")} value={`${avg}`} tone="border-leaf bg-leaf-soft" />
          <SummaryStat label={t("Questions")} value={`${results.length}`} tone="border-sky bg-sky-soft" />
        </div>
      </div>

      <div className={cx("rounded-3xl p-5", levelUp ? "bg-grape-deep text-white" : "border-2 border-line bg-white")}>
        <p className="t-head">{levelUp ? t("Level up! You’re now level {0}", after.level) : t("Level {0}", after.level)}</p>
        <div className={cx("mt-3 h-4 overflow-hidden rounded-full", levelUp ? "bg-white/25" : "bg-ink/10")}>
          <div className={cx("h-full rounded-full transition-all duration-700", levelUp ? "bg-sun" : "bg-grape")} style={{ width: `${Math.round(after.progress * 100)}%` }} />
        </div>
        <p className={cx("mt-1.5 text-sm", levelUp ? "text-white/85" : "text-ink-soft")}>{t("{0}/{1} XP · {2} to level {3}", after.xpIntoLevel, after.xpForNext, after.xpForNext - after.xpIntoLevel, after.level + 1)}</p>
      </div>

      <div className="card p-5">
        <p className="mb-2 t-head">{changes.length ? t("What changed") : t("This session")}</p>
        {changes.length > 0 ? (
          <ul className="space-y-2">
            {changes.map((c) => (
              <li key={c.topicId + c.to} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{titleOf(material, c)}</span>
                <StatusChip status={c.from} /> <IconArrowRight size={16} /> <StatusChip status={c.to} />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="divide-y divide-line">
            {[...byTopic.entries()].map(([tid, scores]) => (
              <li key={tid} className="flex items-center justify-between gap-3 py-1.5">
                <span className="truncate font-semibold">{material.topics.find((t) => t.id === tid)?.title}</span>
                <span className="shrink-0 text-sm font-bold text-ink-soft">{scores.join(" · ")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:col-span-2">
        <LinkButton href={`/material?id=${material.id}`} size="lg">
          {t("Continue the path")}{" "}<IconArrowRight size={20} />
        </LinkButton>
        {weak.length > 0 ? (
          <LinkButton href={`/practice?id=${material.id}&mode=weak&r=${stamp}`} tone="cherry" size="lg">
            <IconTarget size={22} />{" "}{t("Practise weak topics")}
          </LinkButton>
        ) : (
          <LinkButton href="/home" tone="white" size="lg">
            {t("Back home")}
          </LinkButton>
        )}
      </div>
    </div>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={cx("rounded-2xl border-2 px-2 py-2.5", tone)}>
      <p className="text-[0.7rem] font-bold uppercase tracking-wider text-ink-soft">{label}</p>
      <p className="t-title">{value}</p>
    </div>
  );
}
