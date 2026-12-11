"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useMaterial, useProgress } from "@/lib/hooks";
import { addAnswer, getState, rememberQuestions, uid, useStore } from "@/lib/store";
import { computeProgress, difficultyFor, isDue, STATUS_LABEL } from "@/lib/mastery";
import { QUESTION_TYPES, QUESTION_TYPE_LABEL, type Grade, type Material, type Question, type TopicProgress, type TopicStatus } from "@/lib/types";
import { speak, stopSpeaking, useDictation } from "@/lib/speech";
import { getLanguage } from "@/lib/languages";
import { LanguagePicker, Loading } from "@/components/shell";
import { Mascot } from "@/components/mascot";
import { QuoteCard } from "@/components/source";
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

type Mode = "all" | "weak" | "topic" | "due";
type Phase = "loading" | "answer" | "grading" | "feedback" | "done" | "error" | "empty";

interface Result {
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

function planSlots(material: Material, progress: TopicProgress[], mode: Mode, topicId: string | null): string[] {
  const byId = new Map(progress.map((p) => [p.topicId, p]));
  if (mode === "topic" && topicId) return [topicId, topicId, topicId, topicId];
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
  const params = useSearchParams();
  const id = params.get("id");
  const mode = (params.get("mode") as Mode) || "all";
  const topicParam = params.get("topic");
  const ready = useStore((s) => s.ready);
  const material = useMaterial(id);
  if (!ready) return <Loading label="Getting your questions ready" />;
  if (!material)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <Mascot mood="hmm" size={110} />
        <p className="font-display text-2xl font-bold">We can’t find that material</p>
        <LinkButton href="/">Back to library</LinkButton>
      </div>
    );
  return <Session key={`${material.id}-${mode}-${topicParam}-${params.get("r")}`} material={material} mode={mode} topicParam={topicParam} />;
}

function Session({ material, mode, topicParam }: { material: Material; mode: Mode; topicParam: string | null }) {
  const language = useStore((s) => s.settings.language);
  const readAloud = useStore((s) => s.settings.readAloud);
  const progress = useProgress(material);
  const [slots] = useState(() => planSlots(material, progress, mode, topicParam));
  const [questions, setQuestions] = useState<(Question | undefined)[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(slots.length ? "loading" : "empty");
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [lastChange, setLastChange] = useState<Change | null>(null);
  const [demo, setDemo] = useState(false);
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
          avoid: previous,
        })
        .then(async (r) => {
          const q = r.data[0];
          if (!q) throw new ApiError("We couldn't make a question from this part of your material.", 500);
          const question: Question = { ...q, id: uid("q_"), materialId: material.id, topicId: tid, difficulty, language: lang };
          if (r.demo) setDemo(true);
          await rememberQuestions([question]);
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
    [slots, material, topicOf],
  );

  const load = useCallback(
    async (i: number) => {
      setError(null);
      if (!questions[i]) setPhase("loading");
      try {
        await fetchSlot(i);
        setPhase("answer");
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "We couldn't load the next question.");
        setPhase("error");
      }
    },
    [fetchSlot, questions],
  );

  // First question
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start loading the first question on mount
    if (slots.length) load(0);
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = questions[index];

  // Read the question aloud when it appears, if the learner turned that on.
  useEffect(() => {
    if (phase === "answer" && current && readAloud) speak(current.prompt, current.language);
    if (phase === "answer") answerRef.current?.focus();
  }, [phase, current, readAloud]);

  // Language switch mid-session: translate the visible question (and feedback) instead of starting over.
  const [translating, setTranslating] = useState(false);
  useEffect(() => {
    if (!current || current.language === language || translating) return;
    let cancelled = false;
    (async () => {
      setTranslating(true);
      try {
        const last = results[results.length - 1];
        const showingFeedback = phase === "feedback" && last?.question.id === current.id;
        const texts = [current.prompt, current.referenceAnswer, ...current.rubric];
        const fb = showingFeedback ? [last.grade.explanation, ...last.grade.right, ...last.grade.missing, ...last.grade.notCovered] : [];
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
          const grade: Grade = { ...g, explanation, right: take(g.right.length), missing: take(g.missing.length), notCovered: take(g.notCovered.length) };
          setResults((rs) => rs.map((x, j) => (j === rs.length - 1 ? { ...x, question: q, grade } : x)));
        }
      } catch {
        /* keep the original language if translation fails */
      } finally {
        if (!cancelled) setTranslating(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, current?.id, current?.language]);

  async function submit(skipped = false) {
    if (!current || phase !== "answer") return;
    dict.stop();
    stopSpeaking();
    const text = skipped ? "" : answer.trim();
    if (!skipped && text.length < 3) return;
    setPhase("grading");
    const before = computeProgress(material.id, [current.topicId], getState().answers)[0];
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
        const pages = (() => {
          const t = topicOf(current.topicId);
          const ps = material.pages.filter((p) => p.n >= t.pageStart && p.n <= t.pageEnd && p.text.trim());
          return ps.length ? ps : material.pages.slice(0, 3);
        })();
        const r = await api.grade({
          question: { prompt: current.prompt, type: current.type, referenceAnswer: current.referenceAnswer, rubric: current.rubric },
          answer: text,
          pages,
          language: current.language,
        });
        grade = r.data;
        if (r.demo) setDemo(true);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "We couldn't mark your answer.");
        setPhase("answer");
        return;
      }
    }
    await addAnswer({
      id: uid("a_"),
      materialId: material.id,
      topicId: current.topicId,
      questionId: current.id,
      question: current.prompt,
      type: current.type,
      answer: text,
      grade,
      at: Date.now(),
    });
    const after = computeProgress(material.id, [current.topicId], getState().answers)[0];
    if (after.status !== before.status) {
      const c: Change = { topicId: current.topicId, title: topicOf(current.topicId).title, from: before.status, to: after.status };
      setChanges((cs) => [...cs.filter((x) => x.topicId !== c.topicId || x.from !== c.from), c]);
      setLastChange(c);
    } else setLastChange(null);
    setResults((rs) => [...rs, { question: current, answer: text, grade, skipped }]);
    setError(null);
    setPhase("feedback");
    // Prefetch the next question now, with difficulty based on the updated mastery.
    fetchSlot(index + 1).catch(() => {});
  }

  function next() {
    setAnswer("");
    setLastChange(null);
    if (index + 1 >= slots.length) {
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
          <Mascot mood="cheer" size={120} />
          <p className="font-display text-2xl font-bold">{mode === "weak" ? "No weak topics right now" : "Nothing due right now"}</p>
          <p className="text-ink-soft">Nice. Practise everything to keep it that way.</p>
          <LinkButton href={`/practice?id=${material.id}&mode=all`}>Practise all topics</LinkButton>
        </div>
      </Frame>
    );

  if (phase === "done") return <Summary material={material} results={results} changes={changes} />;

  const last = results[results.length - 1];
  const showFeedback = phase === "feedback" && last && last.question.id === current?.id;
  const topic = current ? topicOf(current.topicId) : topicOf(slots[index]);

  return (
    <Frame material={material} progressValue={((index + (showFeedback ? 1 : 0)) / slots.length) * 100} counter={`${Math.min(index + 1, slots.length)} / ${slots.length}`}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {demo && (
            <p className="mb-4 rounded-2xl bg-sun-soft px-4 py-2 text-sm font-semibold">
              Demo mode: questions and marks are simulated because no AI key is configured.
            </p>
          )}

          {(phase === "loading" || !current) && phase !== "error" && (
            <Card className="flex flex-col items-center gap-3 py-14 text-center" role="status">
              <Mascot mood="think" size={110} className="animate-bob" />
              <p className="font-display text-xl font-bold">Writing a question about “{topic.title}”…</p>
              <p className="text-sm text-ink-soft">Using only {material.kind === "pdf" || material.kind === "sample" ? "pages" : "sections"} {topic.pageStart}–{topic.pageEnd} of your material</p>
            </Card>
          )}

          {phase === "error" && (
            <Card className="flex flex-col items-center gap-4 py-12 text-center" role="alert">
              <Mascot mood="hmm" size={100} />
              <p className="font-display text-xl font-bold">{error}</p>
              <Button onClick={() => load(index)}>
                <IconRefresh size={20} /> Try again
              </Button>
            </Card>
          )}

          {current && (phase === "answer" || phase === "grading" || showFeedback) && (
            <div className="space-y-4 animate-rise" key={current.id}>
              <Card className="p-6">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-grape-soft px-3 py-1 text-sm font-bold text-grape-deep">{QUESTION_TYPE_LABEL[current.type]}</span>
                  <span className="rounded-full bg-ink/5 px-3 py-1 text-sm font-bold text-ink-soft">{topic.title}</span>
                  <span className="rounded-full bg-ink/5 px-3 py-1 text-sm font-bold capitalize text-ink-soft">{current.difficulty}</span>
                  {translating && <span className="text-sm font-bold text-sky-deep">Translating…</span>}
                </div>
                <div className="flex items-start gap-3">
                  <h1 className="prose-read flex-1 font-display text-[1.45rem] font-semibold leading-snug sm:text-2xl" lang={current.language}>
                    {current.prompt}
                  </h1>
                  <button
                    onClick={() => speak(current.prompt, current.language)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/5 hover:bg-ink/10"
                    aria-label="Read the question aloud"
                  >
                    <IconSpeaker size={20} />
                  </button>
                </div>
              </Card>

              {!showFeedback ? (
                <Card className="p-4 sm:p-5">
                  <label htmlFor="answer" className="mb-2 block font-bold">
                    Your answer, in your own words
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
                    placeholder={`Type or speak your answer in ${getLanguage(current.language).native}…`}
                    className="prose-read w-full resize-y rounded-2xl bg-cream p-4 text-[1.05rem] leading-relaxed outline-none ring-grape focus:ring-2"
                  />
                  {dict.error && <p className="mt-2 text-sm font-semibold text-cherry-deep">{dict.error}</p>}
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
                        <IconMic size={20} /> {dict.listening ? "Stop" : "Speak"}
                      </Button>
                    )}
                    <Button tone="ghost" onClick={() => submit(true)} disabled={phase === "grading"}>
                      <IconSkip size={18} /> I don’t know
                    </Button>
                    <Button className="ml-auto" tone="leaf" onClick={() => submit()} disabled={phase === "grading" || answer.trim().length < 3}>
                      {phase === "grading" ? "Checking against your material…" : "Check my answer"}
                    </Button>
                  </div>
                </Card>
              ) : (
                <Feedback material={material} result={last} change={lastChange} onNext={next} isLast={index + 1 >= slots.length} />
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
  return (
    <div className="min-h-dvh">
      <div className="sticky top-0 z-30 bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            href={`/material?id=${material.id}`}
            aria-label="End practice and go back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-[var(--shadow-soft)] hover:bg-paper"
          >
            <IconClose />
          </Link>
          <div className="flex-1">
            <ProgressBar value={progressValue} tone="bg-leaf" label="Session progress" />
          </div>
          {counter && <span className="hidden w-12 text-right font-display font-bold text-ink-soft sm:block">{counter}</span>}
          <LanguagePicker compact />
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">{children}</div>
    </div>
  );
}

function Feedback({ material, result, change, onNext, isLast }: { material: Material; result: Result; change: Change | null; onNext: () => void; isLast: boolean }) {
  const { grade } = result;
  const s = grade.score;
  const mood = s >= 80 ? "cheer" : s >= 50 ? "happy" : "hmm";
  const headline = result.skipped ? "Here's what your material says" : s >= 80 ? "Great answer!" : s >= 50 ? "Good start — a few gaps" : "Not quite yet";
  const tone = s >= 80 ? "bg-leaf-soft" : s >= 50 ? "bg-sky-soft" : "bg-cherry-soft";
  const nextBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => nextBtn.current?.focus(), []);

  return (
    <div className="space-y-4" aria-live="polite">
      <Card className={cx("flex flex-col gap-5 p-6 sm:flex-row sm:items-center animate-pop", tone)}>
        <div className="flex items-center gap-4">
          <ScoreRing score={s} />
          <Mascot mood={mood} size={92} className="sm:hidden" />
        </div>
        <div className="flex-1">
          <p className="font-display text-2xl font-bold">{headline}</p>
          <p className="prose-read mt-1 leading-relaxed">{grade.explanation}</p>
        </div>
        <Mascot mood={mood} size={110} className="hidden shrink-0 sm:block" />
      </Card>

      {change && (
        <div className={cx("flex items-center gap-3 rounded-2xl p-4 font-semibold animate-rise", change.to === "weak" ? "bg-cherry-soft" : "bg-leaf-soft")} role="status">
          {change.to === "weak" ? <IconTarget className="shrink-0 text-cherry-deep" /> : <IconCheckCircle className="shrink-0 text-leaf-deep" />}
          <span>
            “{change.title}” moved from {STATUS_LABEL[change.from]} to <b>{STATUS_LABEL[change.to]}</b>.
            {change.to === "weak" ? " It's now on your weak list, and we'll bring it back tomorrow." : ""}
          </span>
        </div>
      )}

      <div className={cx("grid gap-4", grade.right.length > 0 && grade.missing.length > 0 && "md:grid-cols-2")}>
        {grade.right.length > 0 && (
          <Card>
            <p className="mb-2 flex items-center gap-2 font-display text-lg font-bold text-leaf-deep">
              <IconCheckCircle /> What you got right
            </p>
            <ul className="space-y-1.5">
              {grade.right.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-leaf" aria-hidden="true" /> {r}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {grade.missing.length > 0 && (
          <Card>
            <p className="mb-2 flex items-center gap-2 font-display text-lg font-bold text-cherry-deep">
              <IconAlert /> {result.skipped ? "Key points" : "What was missing"}
            </p>
            <ul className="space-y-1.5">
              {grade.missing.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-cherry" aria-hidden="true" /> {r}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {grade.notCovered.length > 0 && (
        <Card className="bg-grape-soft">
          <p className="mb-1 flex items-center gap-2 font-bold">
            <IconMinusCircle className="text-grape-deep" /> Not in your material, so not counted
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
          <summary className="cursor-pointer font-bold">Compare with a model answer</summary>
          <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
            <div className="rounded-xl bg-cream p-3">
              <p className="mb-1 font-bold text-ink-soft">You wrote</p>
              <p className="whitespace-pre-wrap">{result.answer}</p>
            </div>
            <div className="rounded-xl bg-leaf-soft p-3">
              <p className="mb-1 font-bold text-ink-soft">From your material</p>
              <p>{result.question.referenceAnswer}</p>
            </div>
          </div>
        </details>
      )}

      <div className="sticky bottom-3 flex justify-end lg:static">
        <Button ref={nextBtn} size="lg" onClick={onNext} className="w-full sm:w-auto">
          {isLast ? "See my results" : "Next question"} <IconArrowRight size={22} />
        </Button>
      </div>
    </div>
  );
}

function TopicPanel({ material, focusTopicId, changes }: { material: Material; focusTopicId?: string; changes: Change[] }) {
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
              t.id === focusTopicId ? "bg-orange-soft" : "bg-cream",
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
      <aside className="hidden lg:block" aria-label="Your topics, updated live">
        <Card className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto p-4">
          <p className="font-display text-lg font-bold">Your topics</p>
          <p className="mb-3 text-sm text-ink-soft">
            {weak.length ? `${weak.length} weak right now` : "No weak topics right now"} · updates as you answer
          </p>
          {list}
        </Card>
      </aside>
      <div className="lg:hidden">
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3 font-bold shadow-[var(--shadow-soft)]"
        >
          <span className="flex items-center gap-2">
            <IconTarget size={20} className={weak.length ? "text-cherry-deep" : "text-ink-soft"} />
            {weak.length ? `Weak topics: ${weak.length}` : "Your topics"}
          </span>
          <span className="text-sm text-ink-soft">{open ? "Hide" : "Show"}</span>
        </button>
        {open && <div className="mt-2 rounded-2xl bg-white p-3 shadow-[var(--shadow-soft)]">{list}</div>}
      </div>
    </>
  );
}

function Summary({ material, results, changes }: { material: Material; results: Result[]; changes: Change[] }) {
  const progress = useProgress(material);
  const [stamp] = useState(() => Date.now());
  const avg = results.length ? Math.round(results.reduce((a, r) => a + r.grade.score, 0) / results.length) : 0;
  const weak = progress.filter((p) => p.status === "weak");
  const mood = avg >= 80 ? "cheer" : avg >= 50 ? "happy" : "hmm";
  const byTopic = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const r of results) m.set(r.question.topicId, [...(m.get(r.question.topicId) ?? []), r.grade.score]);
    return m;
  }, [results]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Card className="flex flex-col items-center gap-3 p-8 text-center animate-pop">
        <Mascot mood={mood} size={140} />
        <h1 className="font-display text-3xl font-bold">
          {avg >= 80 ? "You really understand this!" : avg >= 50 ? "Solid progress" : "Good effort — now we know what to work on"}
        </h1>
        <p className="text-ink-soft">
          {results.length} questions · average score <b className="text-ink">{avg}</b>/100
        </p>
      </Card>

      {changes.length > 0 && (
        <Card className="mt-4">
          <p className="mb-2 font-display text-lg font-bold">What changed</p>
          <ul className="space-y-2">
            {changes.map((c) => (
              <li key={c.topicId + c.to} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{c.title}</span>
                <StatusChip status={c.from} /> <IconArrowRight size={16} /> <StatusChip status={c.to} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-4">
        <p className="mb-2 font-display text-lg font-bold">This session</p>
        <ul className="divide-y divide-line">
          {[...byTopic.entries()].map(([tid, scores]) => (
            <li key={tid} className="flex items-center justify-between gap-3 py-2">
              <span className="font-semibold">{material.topics.find((t) => t.id === tid)?.title}</span>
              <span className="text-sm font-bold text-ink-soft">{scores.join(" · ")}</span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {weak.length > 0 ? (
          <LinkButton href={`/practice?id=${material.id}&mode=weak&r=${stamp}`} tone="cherry" size="lg">
            <IconTarget size={22} /> Practise my weak topics
          </LinkButton>
        ) : (
          <LinkButton href={`/practice?id=${material.id}&mode=all&r=${stamp}`} size="lg">
            Keep practising
          </LinkButton>
        )}
        <LinkButton href={`/material?id=${material.id}`} tone="white" size="lg">
          Back to topics
        </LinkButton>
      </div>
    </div>
  );
}
