"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useMaterial, useProgress } from "@/lib/hooks";
import { addAnswer, uid, useStore } from "@/lib/store";
import { useDictation } from "@/lib/speech";
import { TEACH_PREFIX, xpForAnswer } from "@/lib/gamification";
import type { Grade, Material, Slip, Topic } from "@/lib/types";
import { Loading } from "@/components/shell";
import { Mascot, type Pose } from "@/components/mascot";
import { SourceDrawer } from "@/components/source";
import { Button, LinkButton, Spinner, cx } from "@/components/ui";
import { IconArrowLeft, IconCheck, IconCheckCircle, IconFile, IconMic, IconClose } from "@/components/icons";
import { playSound } from "@/lib/sound";
import { useT } from "@/lib/i18n";

export function TeachView() {
  const t = useT();
  const params = useSearchParams();
  const ready = useStore((s) => s.ready);
  const material = useMaterial(params.get("id"));
  const progress = useProgress(material);
  if (!ready) return <Loading label={t("Waking Studdy up")} />;
  if (!material)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-20 text-center">
        <Mascot pose="dizzy" size={150} />
        <h1 className="t-title">{t("We can’t find that material")}</h1>
        <LinkButton href="/home">{t("Back home")}</LinkButton>
      </div>
    );
  // Without a topic in the link, start with the one that needs the most help.
  const order = { weak: 0, learning: 1, strong: 2, new: 3 };
  const weakest = [...progress].sort((a, b) => order[a.status] - order[b.status])[0];
  const topic = material.topics.find((t) => t.id === params.get("topic")) ?? material.topics.find((t) => t.id === weakest?.topicId) ?? material.topics[0];
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-10 pt-5 sm:px-8 lg:pt-8">
      <Link href={`/material?id=${material.id}`} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-white/85 px-4 font-bold text-ink-soft hover:text-ink">
        <IconArrowLeft size={18} /> {material.title}
      </Link>
      <nav aria-label={t("Topic")} className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none">
        {material.topics.map((t) => (
          <Link
            key={t.id}
            href={`/teach?id=${material.id}&topic=${t.id}`}
            aria-current={t.id === topic.id ? "page" : undefined}
            className={cx("flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-bold transition active:scale-95", t.id === topic.id ? "bg-brand text-white" : "bg-white/85 text-ink-soft hover:bg-white hover:text-ink")}
          >
            {t.title}
          </Link>
        ))}
      </nav>
      <Round key={material.id + topic.id} material={material} topic={topic} />
    </div>
  );
}

type Phase = "loading" | "spot" | "fix" | "marking" | "done";

function Round({ material, topic }: { material: Material; topic: Topic }) {
  const t = useT();
  const language = useStore((s) => s.settings.language);
  const [phase, setPhase] = useState<Phase>("loading");
  const [slip, setSlip] = useState<Slip | null>(null);
  const [cleared, setCleared] = useState<number[]>([]);
  const [text, setText] = useState("");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sourcePage, setSourcePage] = useState<number | null>(null);
  const used = useRef<string[]>([]);
  const started = useRef(false);
  const dict = useDictation(language, (t) => setText((v) => (v ? v + " " : "") + t));

  const inTopic = material.pages.filter((p) => p.n >= topic.pageStart && p.n <= topic.pageEnd && p.text.trim());
  const pages = inTopic.length ? inTopic : material.pages.slice(0, 3);
  const unit = material.kind === "pdf" || material.kind === "sample" ? "p." : "§";

  async function start() {
    setPhase("loading");
    setError(null);
    setCleared([]);
    setText("");
    setGrade(null);
    try {
      const r = await api.teach({ topic: { title: topic.title, summary: topic.summary }, pages, language, avoid: used.current.slice(-6) });
      used.current.push(r.data.lines[r.data.wrongLine]);
      setSlip(r.data);
      setPhase("spot");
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

  async function teach() {
    if (!slip || text.trim().length < 3) return;
    dict.stop();
    setPhase("marking");
    setError(null);
    const prompt = t("{0} “{1}” What is wrong with that, and what is right?", TEACH_PREFIX, slip.lines[slip.wrongLine]);
    try {
      const r = await api.grade({ question: { prompt, type: "spot_mistake", referenceAnswer: slip.correction, rubric: [slip.correction] }, answer: text, pages, language });
      setGrade(r.data);
      await addAnswer({ id: uid("a"), materialId: material.id, topicId: topic.id, questionId: uid("q"), question: prompt, type: "spot_mistake", answer: text.trim(), grade: r.data, at: Date.now() });
      if (r.data.score >= 60) playSound("lesson");
      setPhase("done");
    } catch (e) {
      setError(t((e as Error).message));
      setPhase("fix");
    }
  }

  // Language switch mid-round: translate the lines on screen instead of starting over.
  const slipLanguage = useRef(language);
  useEffect(() => {
    if (!slip || slipLanguage.current === language) return;
    const from = slipLanguage.current;
    slipLanguage.current = language;
    api
      .translate({ texts: [...slip.lines, slip.correction], language })
      .then((r) => setSlip((s) => (s === slip ? { ...slip, lines: r.data.slice(0, slip.lines.length), correction: r.data[slip.lines.length] } : s)))
      .catch(() => (slipLanguage.current = from));
  }, [language, slip]);

  const misses = cleared.length;
  const good = (grade?.score ?? 0) >= 60;
  const studdy: { pose: Pose; says: string } = {
    loading: { pose: "highlight" as Pose, says: t("Today I’m the one explaining “{0}”. Let me get my notes…", topic.title) },
    spot: { pose: (misses ? "think" : "juggle") as Pose, says: misses ? t("Hmm, I’m sure about that one. Which line is wrong?") : t("I learned this all by myself! But one of these lines is wrong. Can you catch it?") },
    fix: { pose: "dizzy" as Pose, says: t("Oh no, that’s wrong? Then teach me. What should I have said?") },
    marking: { pose: "think" as Pose, says: t("Wait, let me check that with the book…") },
    done: { pose: (good ? "trophy" : "detective") as Pose, says: good ? t("Now I get it! Thank you, teacher.") : t("I think part of it is still missing. Look at what the book says.") },
  }[phase];

  return (
    <section aria-label={t("Teach Studdy: {0}", topic.title)} className="mt-5">
      <div className="flex items-center gap-2 sm:gap-4">
        <Mascot pose={studdy.pose} size={190} priority className="max-sm:h-28! max-sm:w-28!" />
        <div className="relative min-w-0 flex-1 rounded-3xl bg-white p-5 shadow-[var(--shadow-soft)]" aria-live="polite">
          <span aria-hidden="true" className="absolute -left-2 top-1/2 h-5 w-5 -translate-y-1/2 rotate-45 bg-white" />
          <h1 className="t-foot relative text-brand">{t("Teach Studdy")}</h1>
          <p className="t-title relative mt-1">{studdy.says}</p>
        </div>
      </div>

      {phase === "loading" && !error && (
        <p role="status" className="mt-8 flex items-center justify-center gap-2 font-bold">
          <Spinner />{" "}{t("Writing an explanation with one hidden mistake")}
        </p>
      )}

      {slip && phase !== "loading" && (
        <ol className="mt-6 flex flex-col gap-3">
          {slip.lines.map((line, i) => {
            const caught = phase !== "spot" && i === slip.wrongLine;
            const fine = cleared.includes(i) || (phase !== "spot" && i !== slip.wrongLine);
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={phase !== "spot" || fine}
                  onClick={() => (i === slip.wrongLine ? setPhase("fix") : setCleared([...cleared, i]))}
                  className={cx(
                    "flex w-full items-center gap-4 rounded-3xl px-5 py-4 text-left text-[1.0625rem] transition",
                    caught ? "bg-cherry-soft shadow-[var(--shadow-soft)]" : fine ? "bg-white/70 text-ink-soft" : "bg-white shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] active:scale-[0.98]",
                  )}
                >
                  <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold", caught ? "bg-cherry-deep text-white" : fine ? "bg-leaf-deep text-white" : "bg-brand-soft text-brand-deep")}>
                    {caught ? <IconClose size={18} /> : fine ? <IconCheck size={18} /> : i + 1}
                  </span>
                  <span className={caught ? "font-bold line-through decoration-cherry-deep decoration-2" : undefined}>{line}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {(phase === "fix" || phase === "marking") && (
        <div className="card mt-5 animate-rise p-5">
          <label className="t-head block" htmlFor="teach-answer">
            {t("Teach it in your own words")}
          </label>
          <textarea
            id="teach-answer"
            autoFocus
            rows={3}
            value={dict.listening && dict.interim ? `${text} ${dict.interim}` : text}
            onChange={(e) => setText(e.target.value)}
            disabled={phase === "marking"}
            className="field mt-2 w-full p-4"
            placeholder={t("Actually, Studdy…")}
          />
          <div className="mt-3 flex items-center gap-3">
            <Button size="lg" onClick={teach} disabled={phase === "marking" || text.trim().length < 3} className="flex-1 sm:flex-none">
              {phase === "marking" ? <Spinner /> : t("Teach Studdy")}
            </Button>
            {dict.supported && (
              <button
                type="button"
                onClick={dict.listening ? dict.stop : dict.start}
                aria-label={dict.listening ? t("Stop dictation") : t("Speak your answer")}
                aria-pressed={dict.listening}
                className={cx("flex h-14 w-14 items-center justify-center rounded-full transition active:scale-90", dict.listening ? "animate-pulse bg-cherry-deep text-white" : "bg-brand-soft text-brand")}
              >
                <IconMic size={24} />
              </button>
            )}
          </div>
        </div>
      )}

      {phase === "done" && slip && grade && (
        <div className="card mt-5 animate-rise p-5 sm:p-6">
          <p className="t-title">{t("{0}/100, +{1} XP", grade.score, xpForAnswer(grade.score))}</p>
          <p className="mt-2">{grade.explanation}</p>
          <p className="mt-4 rounded-2xl bg-leaf-soft px-4 py-3">
            <b>{t("What’s right:")}{" "}</b>
            {slip.correction}
          </p>
          {slip.citation.quote && (
            <button onClick={() => setSourcePage(slip.citation.page)} className="mt-3 block w-full rounded-2xl bg-paper px-4 py-3 text-left transition hover:bg-brand-soft">
              <span className="flex items-center gap-1.5 text-sm font-bold text-sky-deep">
                {slip.citation.verified ? <IconCheckCircle size={16} className="text-leaf-deep" /> : <IconFile size={16} />}
                {unit} {slip.citation.page}
                {slip.citation.verified ? t(", quote checked against your material") : ""}
              </span>
              <span className="mt-1 block">“{slip.citation.quote}”</span>
            </button>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button size="lg" onClick={start}>
              {t("Another round")}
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

      {sourcePage !== null && <SourceDrawer material={material} page={sourcePage} onClose={() => setSourcePage(null)} />}
    </section>
  );
}
