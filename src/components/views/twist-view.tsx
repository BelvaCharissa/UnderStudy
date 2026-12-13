"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { CARRY_OVER_GAP, TWIST_PREFIX, xpForAnswer } from "@/lib/gamification";
import { useMaterial, useProgress } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { playSound } from "@/lib/sound";
import { useDictation } from "@/lib/speech";
import { addAnswer, uid, useStore } from "@/lib/store";
import { pickTopic, topicPages } from "@/lib/topics";
import type { Grade, Material, Topic, Twist } from "@/lib/types";
import { MixUps } from "@/components/feedback";
import { IconArrowLeft, IconArrowRight, IconMic } from "@/components/icons";
import { Mascot, type Pose } from "@/components/mascot";
import { Loading } from "@/components/shell";
import { QuoteCard } from "@/components/source";
import { Button, LinkButton, ScoreRing, Spinner, cx } from "@/components/ui";

/** "Twist test": one idea, asked in a familiar situation and then in a new one. */
export function TwistView() {
  const t = useT();
  const params = useSearchParams();
  const ready = useStore((s) => s.ready);
  const material = useMaterial(params.get("id"));
  const progress = useProgress(material);
  // Picked once, so a new mark does not jump to another topic in the middle of the test.
  const [first, setFirst] = useState<string | null>(null);
  if (!ready) return <Loading label={t("Waking Studdy up")} />;
  if (!material)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-20 text-center">
        <Mascot pose="dizzy" size={150} />
        <h1 className="t-title">{t("We can’t find that material")}</h1>
        <LinkButton href="/home">{t("Back home")}</LinkButton>
      </div>
    );
  const topic = pickTopic(material, progress, params.get("topic") ?? first);
  if (!params.get("topic") && first !== topic.id) setFirst(topic.id);
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-10 pt-5 sm:px-8 lg:pt-8">
      <Link href={`/material?id=${material.id}`} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-white/85 px-4 font-bold text-ink-soft hover:text-ink">
        <IconArrowLeft size={18} /> {material.title}
      </Link>
      <nav aria-label={t("Topic")} className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none">
        {material.topics.map((x) => (
          <Link
            key={x.id}
            href={`/twist?id=${material.id}&topic=${x.id}`}
            aria-current={x.id === topic.id ? "page" : undefined}
            className={cx("flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-bold transition active:scale-95", x.id === topic.id ? "bg-brand text-white" : "bg-white/85 text-ink-soft hover:bg-white hover:text-ink")}
          >
            {x.title}
          </Link>
        ))}
      </nav>
      <Round key={material.id + topic.id} material={material} topic={topic} />
    </div>
  );
}

type Phase = "loading" | "answer" | "marking" | "done";

function Round({ material, topic }: { material: Material; topic: Topic }) {
  const t = useT();
  const language = useStore((s) => s.settings.language);
  const [phase, setPhase] = useState<Phase>("loading");
  const [twist, setTwist] = useState<Twist | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(["", ""]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef<string[]>([]);
  const started = useRef(false);
  const twistLanguage = useRef(language);
  const write = (text: (old: string) => string) => setAnswers((all) => all.map((a, i) => (i === step ? text(a) : a)));
  const dict = useDictation(language, (x) => write((v) => (v ? v + " " : "") + x));
  const pages = topicPages(material, topic);

  async function start() {
    setPhase("loading");
    setError(null);
    setStep(0);
    setAnswers(["", ""]);
    setGrades([]);
    const asking = language;
    try {
      const r = await api.twist({ topic: { title: topic.title, summary: topic.summary }, pages, language: asking, avoid: asked.current.slice(-6) });
      asked.current.push(...r.data.cases.map((c) => c.prompt.slice(0, 1000)));
      twistLanguage.current = asking;
      setTwist(r.data);
      setPhase("answer");
    } catch (e) {
      setError(t((e as Error).message));
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Language switch in the middle: translate both questions instead of starting over.
  useEffect(() => {
    if (!twist || phase === "marking" || twistLanguage.current === language) return;
    const from = twistLanguage.current;
    twistLanguage.current = language;
    api
      .translate({ texts: [twist.idea, ...twist.cases.flatMap((c) => [c.prompt, c.referenceAnswer, ...c.rubric])], language })
      .then((r) => {
        const out = [...r.data];
        const idea = out.shift()!;
        const cases = twist.cases.map((c) => ({ ...c, prompt: out.shift()!, referenceAnswer: out.shift()!, rubric: c.rubric.map(() => out.shift()!) }));
        setTwist((now) => (now === twist ? { idea, cases } : now));
      })
      .catch(() => (twistLanguage.current = from));
  }, [language, twist, phase]);

  async function mark() {
    if (!twist) return;
    dict.stop();
    setPhase("marking");
    setError(null);
    try {
      const marks = await Promise.all(
        twist.cases.map((c, i) =>
          api.grade({ question: { prompt: c.prompt, type: "apply", referenceAnswer: c.referenceAnswer, rubric: c.rubric }, answer: answers[i].trim(), pages: material.pages.filter((p) => p.text.trim()), language }),
        ),
      );
      const result = marks.map((m) => m.data);
      for (const [i, grade] of result.entries())
        await addAnswer({ id: uid("a_"), materialId: material.id, topicId: topic.id, questionId: uid("q_"), question: `${TWIST_PREFIX} ${twist.cases[i].prompt}`, type: "apply", answer: answers[i].trim(), grade, at: Date.now() });
      setGrades(result);
      if (result[1].score >= 60) playSound("lesson");
      setPhase("done");
    } catch (e) {
      setError(t((e as Error).message));
      setPhase("answer");
    }
  }

  const names = [t("A familiar situation"), t("A new situation")];
  const gap = grades.length ? grades[0].score - grades[1].score : 0;
  const carries = grades.length > 0 && grades[1].score >= 60 && gap < CARRY_OVER_GAP;
  const verdict = !grades.length
    ? ""
    : carries
      ? t("Your understanding carries over. You can use this idea in a situation you have never seen.")
      : gap >= CARRY_OVER_GAP && grades[0].score >= 60
        ? t("You know this idea where you learned it, but it slips when the situation changes. Practise using it, not only explaining it.")
        : t("This idea isn’t steady yet in either situation. Read the topic again, then try another twist.");
  const studdy: { pose: Pose; says: string } = {
    loading: { pose: "think" as Pose, says: t("I’m making up two situations about “{0}”…", topic.title) },
    answer: step === 0 ? { pose: "wave" as Pose, says: t("First one. This should feel familiar.") } : { pose: "juggle" as Pose, says: t("Now everything looks different. What still holds?") },
    marking: { pose: "detective" as Pose, says: t("Let me compare your two answers with the book…") },
    done: { pose: (carries ? "trophy" : "hero") as Pose, says: verdict },
  }[phase];
  const text = answers[step];

  return (
    <section aria-label={t("Twist test: {0}", topic.title)} className="mt-5">
      <div className="flex items-center gap-2 sm:gap-4">
        <Mascot pose={studdy.pose} size={190} priority className="max-sm:h-28! max-sm:w-28!" />
        <div className="relative min-w-0 flex-1 rounded-3xl bg-white p-5 shadow-[var(--shadow-soft)]" aria-live="polite">
          <span aria-hidden="true" className="absolute -left-2 top-1/2 h-5 w-5 -translate-y-1/2 rotate-45 bg-white" />
          <h1 className="t-foot relative text-brand">{t("Twist test")}</h1>
          <p className="t-title relative mt-1">{studdy.says}</p>
        </div>
      </div>

      {((phase === "loading" && !error) || phase === "marking") && (
        <p role="status" className="mt-8 flex items-center justify-center gap-2 font-bold">
          <Spinner /> {phase === "marking" ? t("Checking against your material…") : t("Writing two questions about one idea")}
        </p>
      )}

      {phase === "answer" && twist && (
        <div key={step} className="card mt-6 animate-rise p-5 sm:p-6">
          <p className={cx("w-fit rounded-full px-3 py-1 text-sm font-bold", step === 0 ? "bg-sky-soft text-sky-deep" : "bg-grape-soft text-grape-deep")}>
            {step + 1}/2 · {names[step]}
          </p>
          <label htmlFor="twist-answer" className="prose-read mt-3 block whitespace-pre-wrap font-display text-xl font-semibold leading-snug">
            {twist.cases[step].prompt}
          </label>
          <textarea
            id="twist-answer"
            autoFocus
            rows={5}
            maxLength={6000}
            value={dict.listening && dict.interim ? `${text} ${dict.interim}` : text}
            onChange={(e) => write(() => e.target.value)}
            placeholder={t("Your answer, and why…")}
            className="field mt-4 w-full p-4"
          />
          {dict.error && <p className="mt-2 text-sm font-semibold text-cherry-deep">{t(dict.error)}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {dict.supported && (
              <Button tone={dict.listening ? "cherry" : "white"} onClick={dict.listening ? dict.stop : dict.start} aria-pressed={dict.listening}>
                <IconMic size={20} /> {dict.listening ? t("Stop") : t("Speak")}
              </Button>
            )}
            {step === 1 && (
              <Button
                tone="ghost"
                onClick={() => {
                  dict.stop();
                  setStep(0);
                }}
              >
                <IconArrowLeft size={18} /> {t("Previous")}
              </Button>
            )}
            <Button
              className="ml-auto"
              tone="leaf"
              disabled={text.trim().length < 3}
              onClick={() => {
                dict.stop();
                if (step === 0) setStep(1);
                else void mark();
              }}
            >
              {step === 0 ? t("Next situation") : t("Compare my answers")} <IconArrowRight size={20} />
            </Button>
          </div>
        </div>
      )}

      {phase === "done" && twist && (
        <div className="mt-6 space-y-4 animate-rise">
          <div className="card p-5 sm:p-6">
            <p className="text-center">
              <span className="text-sm font-bold text-ink-soft">{t("The idea behind both")}</span>
              <b className="t-title block">{twist.idea}</b>
            </p>
            <div className="mt-4 flex items-center justify-center gap-3 sm:gap-8">
              {grades.map((g, i) => (
                <div key={i} className={cx("flex flex-col items-center gap-2 text-center", i === 1 && "order-3")}>
                  <ScoreRing score={g.score} size={96} />
                  <p className="text-sm font-bold">{names[i]}</p>
                </div>
              ))}
              <div className="order-2 text-center">
                <p className={cx("font-display text-2xl font-bold", gap >= CARRY_OVER_GAP ? "text-cherry-deep" : "text-leaf-deep")}>{gap > 0 ? `−${gap}` : `+${-gap}`}</p>
                <p className="text-xs font-bold text-ink-soft">{t("when the situation changed")}</p>
              </div>
            </div>
            <p className="mt-4 text-center text-sm font-bold text-ink-soft">{t("+{0} XP", grades.reduce((sum, g) => sum + xpForAnswer(g.score), 0))}</p>
          </div>

          {grades.map((g, i) => (
            <details key={i} open={i === 1} className="card p-5">
              <summary className="cursor-pointer t-head">
                {names[i]}, {g.score}/100
              </summary>
              <p className="prose-read mt-3 text-ink-soft">{twist.cases[i].prompt}</p>
              <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-paper p-3">{answers[i]}</p>
              <p className="prose-read mt-3">{g.explanation}</p>
              <p className="mt-3 rounded-2xl bg-leaf-soft p-3">
                <b>{t("A strong answer:")}</b> {twist.cases[i].referenceAnswer}
              </p>
              <div className="mt-3 space-y-3">
                <MixUps items={g.mixedUp ?? []} material={material} />
                <QuoteCard citation={twist.cases[i].citation.verified ? twist.cases[i].citation : g.citation} material={material} />
              </div>
            </details>
          ))}

          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={start}>
              {t("Another twist")}
            </Button>
            <LinkButton href={`/material?id=${material.id}`} size="lg" tone="white">
              {t("Back to the map")}
            </LinkButton>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-cherry-soft p-4 font-bold">
          <span className="flex-1">{error}</span>
          {phase === "loading" && (
            <Button size="sm" onClick={start}>
              {t("Try again")}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
