"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { CALL_PREFIX, xpForAnswer } from "@/lib/gamification";
import { useMaterial, useMaterials, useProgress, useSuggestedMaterial } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { playSound } from "@/lib/sound";
import { speakLine, stopSpeaking, useDictation } from "@/lib/speech";
import { addAnswer, uid, useStore } from "@/lib/store";
import { pickTopic, topicPages } from "@/lib/topics";
import type { CallLine, CallReply, Grade, Material, Topic } from "@/lib/types";
import { IconCheckCircle, IconFile, IconKeyboard, IconMic, IconPhone } from "../icons";
import { Mascot, type Pose } from "../mascot";
import { Loading } from "../shell";
import { SourceDrawer } from "../source";
import { Button, LinkButton, ScoreRing, Spinner, StatusChip, cx } from "../ui";

/** The call ends by itself after this many answers. */
const ANSWERS = 4;
/** This much silence means the learner has finished talking. */
const SILENCE_MS = 1_800;

export function CallView() {
  const t = useT();
  const params = useSearchParams();
  const ready = useStore((s) => s.ready);
  const suggested = useSuggestedMaterial();
  const named = useMaterial(params.get("id"));
  const material = named ?? suggested;
  const topic = named?.topics.find((x) => x.id === params.get("topic"));
  const [round, setRound] = useState(0);
  if (!ready) return <Loading label={t("Waking Studdy up")} />;
  if (!material)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-20 text-center">
        <Mascot pose="papers" size={150} />
        <h1 className="t-title">{t("Add a book first, then Studdy can call you")}</h1>
        <LinkButton href="/add">{t("Add material")}</LinkButton>
      </div>
    );
  if (!topic) return <PickTopic material={material} />;
  return <Call key={`${topic.id}-${round}`} material={material} topic={topic} onAgain={() => setRound(round + 1)} />;
}

/** Choose a book and a topic first; the phone rings after that. */
function PickTopic({ material }: { material: Material }) {
  const t = useT();
  const books = useMaterials();
  const progress = useProgress(material);
  const suggested = pickTopic(material, progress, null);
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-10 pt-5 sm:px-8 lg:pt-10">
      <div className="flex items-center gap-4">
        <Mascot cycle={["wave", "dance"]} size={150} priority className="max-sm:h-28! max-sm:w-28!" />
        <div className="min-w-0">
          <h1 className="t-large">{t("What should Studdy ask you about?")}</h1>
          <p className="mt-1 text-[1.0625rem] font-bold text-ink-soft">{t("Pick a topic and your phone rings.")}</p>
        </div>
      </div>

      <nav aria-label={t("Your books")} className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none">
        {[material, ...books.filter((b) => b.id !== material.id)].map((book) => (
          <Link
            key={book.id}
            href={`/call?id=${book.id}`}
            aria-current={book.id === material.id ? "page" : undefined}
            className={cx("flex min-h-11 max-w-64 shrink-0 items-center rounded-full px-4 text-sm font-bold transition active:scale-95", book.id === material.id ? "bg-brand text-white" : "bg-white/90 text-ink-soft hover:bg-white hover:text-ink")}
          >
            <span className="truncate">{book.title}</span>
          </Link>
        ))}
      </nav>

      <ul className="mt-4 flex flex-col gap-3">
        {material.topics.map((topic) => {
          const status = progress.find((p) => p.topicId === topic.id)?.status ?? "new";
          return (
            <li key={topic.id}>
              <Link href={`/call?id=${material.id}&topic=${topic.id}`} className="group flex items-center gap-4 rounded-3xl bg-white p-4 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] active:scale-[0.98]">
                <span className="min-w-0 flex-1">
                  <b className="t-head block">{topic.title}</b>
                  <span className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StatusChip status={status} />
                    {topic.id === suggested.id && <span className="rounded-full bg-sun-soft px-3 py-1 text-sm font-bold">{t("Good one to start with")}</span>}
                  </span>
                </span>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-leaf-deep text-white transition group-hover:scale-110">
                  <IconPhone size={24} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type Phase = "ringing" | "thinking" | "talking" | "listening" | "marking" | "report";

const POSE: Record<Phase, Pose> = { ringing: "wave", thinking: "think", talking: "dance", listening: "detective", marking: "highlight", report: "trophy" };
const DOT = { yes: "bg-leaf", partly: "bg-sun", no: "bg-cherry" };
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** A spoken exam that feels like a phone call: Studdy asks out loud, listens, and goes after the gaps in each answer. */
function Call({ material, topic, onAgain }: { material: Material; topic: Topic; onAgain: () => void }) {
  const t = useT();
  const language = useStore((s) => s.settings.language);
  const name = useStore((s) => s.profile.name);
  const [phase, setPhase] = useState<Phase>("ringing");
  const [lines, setLines] = useState<CallLine[]>([]);
  const [marks, setMarks] = useState<NonNullable<CallReply["understood"]>[]>([]);
  const [heard, setHeard] = useState("");
  const [typing, setTyping] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [report, setReport] = useState<Grade | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sourcePage, setSourcePage] = useState<number | null>(null);
  const hungUp = useRef(false);
  const dict = useDictation(language, (text) => setHeard((v) => (v ? `${v} ${text}` : text)));
  const { start: listen, stop: stopListening } = dict;
  const keyboard = typing || !dict.supported;

  const call = { topic: { title: topic.title, summary: topic.summary }, pages: topicPages(material, topic), language, name: name.split(" ")[0] };
  const back = `/call?id=${material.id}`;
  const answered = lines.filter((l) => l.by === "learner").length;
  const studdyLine = lines.findLast((l) => l.by === "studdy")?.text;
  // Speech ends long after it started, so its callback reads the latest values from here.
  const keyboardRef = useRef(keyboard);
  const answerRef = useRef(answer);
  useEffect(() => {
    keyboardRef.current = keyboard;
    answerRef.current = answer;
  });
  const live = phase !== "ringing" && phase !== "report";

  useEffect(() => {
    if (phase !== "ringing") return;
    playSound("ring");
    const timer = setInterval(() => playSound("ring"), 2_600);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1_000);
    return () => clearInterval(timer);
  }, [live]);

  // Hang up for real when the learner leaves the page.
  useEffect(() => {
    hungUp.current = false;
    return () => {
      hungUp.current = true;
      stopSpeaking();
    };
  }, []);

  async function studdyTurn(soFar: CallLine[]) {
    setPhase("thinking");
    setError(null);
    try {
      const { data } = await api.call({ ...call, lines: soFar });
      if (hungUp.current) return;
      const { understood } = data;
      if (understood) setMarks((m) => [...m, understood]);
      setLines([...soFar, { by: "studdy", text: data.say }]);
      setHeard("");
      setPhase("talking");
      speakLine(data.say, language, () => {
        if (hungUp.current) return;
        setPhase("listening");
        if (!keyboardRef.current) listen();
      });
    } catch (e) {
      if (!hungUp.current) setError(t((e as Error).message));
    }
  }

  function answer(text: string) {
    stopListening();
    const next: CallLine[] = [...lines, { by: "learner", text: text.trim() }];
    setLines(next);
    if (answered + 1 >= ANSWERS) void finish(next);
    else void studdyTurn(next);
  }

  async function finish(all: CallLine[]) {
    stopListening();
    stopSpeaking();
    setPhase("marking");
    setError(null);
    try {
      const { data } = await api.callReport({ ...call, lines: all });
      if (hungUp.current) return;
      setReport(data);
      setPhase("report");
      playSound(data.score >= 60 ? "course" : "lesson");
      const said = all.filter((l) => l.by === "learner").map((l) => l.text).join(" · ");
      await addAnswer({ id: uid("a"), materialId: material.id, topicId: topic.id, questionId: uid("q"), question: `${CALL_PREFIX} ${topic.title}`, type: "explain", answer: said, grade: data, at: Date.now() });
    } catch (e) {
      if (!hungUp.current) setError(t((e as Error).message));
    }
  }

  // Answer hands-free: a short silence after speaking sends it.
  useEffect(() => {
    if (phase !== "listening" || keyboard || !heard.trim() || dict.interim) return;
    const timer = setTimeout(() => answerRef.current(heard), SILENCE_MS);
    return () => clearTimeout(timer);
  }, [phase, keyboard, heard, dict.interim]);

  if (phase === "report" && report)
    return <Report material={material} topic={topic} report={report} lines={lines} seconds={seconds} onAgain={onAgain} onSource={setSourcePage} sourcePage={sourcePage} />;

  const status = {
    ringing: t("Studdy is calling…"),
    thinking: t("Studdy is thinking…"),
    talking: t("Studdy is talking"),
    listening: keyboard ? t("Your turn, type your answer") : dict.listening ? t("Your turn, just talk") : t("Tap the microphone to answer"),
    marking: t("Writing your report…"),
    report: "",
  }[phase];
  const ring = phase === "listening" ? "bg-leaf" : phase === "talking" || phase === "ringing" ? "bg-orange" : "bg-grape";

  return (
    <section aria-label={t("Call with Studdy about {0}", topic.title)} className="call-sky fixed inset-0 z-50 flex flex-col items-center overflow-y-auto px-5 pb-8 pt-10 text-center text-white">
      <p className="max-w-md text-balance font-bold text-white/85">
        {material.title} · {topic.title}
      </p>
      <h1 className="mt-1 text-4xl font-extrabold">Studdy</h1>
      <p role="status" className="mt-1 flex min-h-7 items-center gap-2 text-lg font-bold text-white/90">
        {(phase === "thinking" || phase === "marking") && !error && <Spinner />}
        {status}
      </p>
      {live && (
        <p className="mt-1 flex items-center gap-3 font-bold tabular-nums text-white/80">
          {clock(seconds)}
          <span className="flex gap-1.5" aria-label={t("{0} of {1} answers", answered, ANSWERS)}>
            {Array.from({ length: ANSWERS }, (_, i) => (
              <span key={i} className={cx("h-3 w-3 rounded-full transition", marks[i] ? DOT[marks[i]] : i < answered ? "bg-white" : "bg-white/30")} />
            ))}
          </span>
        </p>
      )}

      <div className="relative my-auto flex min-h-56 items-center justify-center py-4">
        {[0, 1, 2].map((i) => (
          <span key={i} aria-hidden="true" className={cx("call-ring absolute h-52 w-52 rounded-full opacity-0", ring)} style={{ animationDelay: `${i * 0.8}s` }} />
        ))}
        <span className="relative flex h-56 w-56 items-center justify-center rounded-full bg-white/90 shadow-[var(--shadow-lift)]">
          <Mascot pose={POSE[phase]} size={200} priority />
        </span>
      </div>

      {live && (
        <div className="w-full max-w-xl">
          {studdyLine && (
            <p key={studdyLine} aria-live="polite" className="animate-rise text-balance text-xl font-bold leading-snug sm:text-2xl">
              {studdyLine}
            </p>
          )}
          {phase === "listening" && !keyboard && (heard || dict.interim) && <p className="mt-4 rounded-3xl bg-white/20 px-5 py-3 text-lg">{`${heard} ${dict.interim}`.trim()}</p>}
          {phase === "listening" && keyboard && (
            <form
              className="mt-4 flex items-end gap-2 rounded-[2rem] bg-white p-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (heard.trim()) answer(heard);
              }}
            >
              <textarea
                autoFocus
                rows={1}
                aria-label={t("Your answer, in your own words")}
                value={heard}
                onChange={(e) => setHeard(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.shiftKey) return;
                  e.preventDefault();
                  if (heard.trim()) answer(heard);
                }}
                className="field-sizing-content max-h-32 min-h-12 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 text-left text-ink"
              />
              <Button type="submit" disabled={!heard.trim()}>
                {t("Send")}
              </Button>
            </form>
          )}
          {dict.error && phase === "listening" && !keyboard && <p className="mt-3 font-bold">{t(dict.error)}</p>}
          {error && (
            <div role="alert" className="mt-4 flex items-center gap-3 rounded-3xl bg-white p-4 text-left font-bold text-ink">
              <span className="flex-1">{error}</span>
              <Button size="sm" onClick={() => (phase === "marking" ? finish(lines) : studdyTurn(lines))}>
                {t("Try again")}
              </Button>
            </div>
          )}
        </div>
      )}

      {phase === "ringing" ? (
        <div className="mt-8 flex gap-16">
          <Link href={back} className="call-button">
            <span className="bg-cherry-deep">
              <IconPhone size={32} className="rotate-135" />
            </span>
            {t("Not now")}
          </Link>
          <button
            type="button"
            className="call-button"
            onClick={() => {
              speakLine(" ", language); // phones only allow speech that starts from a tap
              void studdyTurn([]);
            }}
          >
            <span className="animate-wiggle bg-leaf-deep">
              <IconPhone size={32} />
            </span>
            {t("Pick up")}
          </button>
        </div>
      ) : (
        <div className="mt-6 flex items-start gap-6 sm:gap-10">
          {dict.supported && (
            <>
              <button type="button" className="call-button" disabled={phase !== "listening"} aria-pressed={dict.listening} onClick={() => { setTyping(false); if (dict.listening) stopListening(); else listen(); }}>
                <span className={dict.listening ? "animate-pulse bg-leaf-deep" : "bg-white/25"}>
                  <IconMic size={28} />
                </span>
                {t("Speak")}
              </button>
              <button type="button" className="call-button" aria-pressed={typing} onClick={() => { stopListening(); setTyping(true); }}>
                <span className={typing ? "bg-white text-ink" : "bg-white/25"}>
                  <IconKeyboard size={28} />
                </span>
                {t("Type")}
              </button>
            </>
          )}
          {answered > 0 && phase !== "marking" ? (
            <button type="button" className="call-button" onClick={() => finish(lines)}>
              <span className="bg-cherry-deep">
                <IconPhone size={28} className="rotate-135" />
              </span>
              {t("Hang up")}
            </button>
          ) : (
            <Link href={back} className="call-button">
              <span className="bg-cherry-deep">
                <IconPhone size={28} className="rotate-135" />
              </span>
              {t("Hang up")}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

function Report(props: { material: Material; topic: Topic; report: Grade; lines: CallLine[]; seconds: number; onAgain: () => void; onSource: (page: number | null) => void; sourcePage: number | null }) {
  const t = useT();
  const { material, topic, report, lines, onSource } = props;
  const good = report.score >= 60;
  const unit = material.kind === "pdf" || material.kind === "sample" ? t("p.") : "§";
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-8">
      <div className="flex items-center gap-3">
        <Mascot pose={good ? "trophy" : "highlight"} size={150} priority className="max-sm:h-28! max-sm:w-28!" />
        <div className="min-w-0">
          <h1 className="t-large">{t("Your call report")}</h1>
          <p className="mt-1 font-bold text-ink-soft">
            {topic.title} · {clock(props.seconds)}
          </p>
        </div>
      </div>
      <div className="card mt-4 animate-rise p-5 sm:p-6">
        <div className="flex items-center gap-5">
          <ScoreRing score={report.score} />
          <p className="min-w-0 flex-1">
            <b className="t-head block">+{xpForAnswer(report.score)} XP</b>
            {report.explanation}
          </p>
        </div>
        <PointList title={t("What you explained well")} points={report.right} tone="bg-leaf-soft" />
        <PointList title={t("What to work on")} points={report.missing} tone="bg-sun-soft" />
        {report.citation.quote && (
          <button onClick={() => onSource(report.citation.page)} className="mt-3 block w-full rounded-2xl bg-paper px-4 py-3 text-left transition hover:bg-brand-soft">
            <span className="flex items-center gap-1.5 text-sm font-bold text-sky-deep">
              {report.citation.verified ? <IconCheckCircle size={16} className="text-leaf-deep" /> : <IconFile size={16} />}
              {unit} {report.citation.page}
              {report.citation.verified ? t(", quote checked against your material") : ""}
            </span>
            <span className="mt-1 block">“{report.citation.quote}”</span>
          </button>
        )}
        <details className="mt-4">
          <summary className="cursor-pointer font-bold text-brand">{t("Read the whole call")}</summary>
          <ol className="mt-3 flex flex-col gap-2">
            {lines.map((line, i) => (
              <li key={i} className={cx("max-w-[85%] rounded-3xl px-4 py-2.5", line.by === "studdy" ? "self-start bg-brand-soft" : "self-end bg-brand text-white")}>
                {line.text}
              </li>
            ))}
          </ol>
        </details>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <LinkButton href={`/practice?id=${material.id}&mode=topic&topic=${topic.id}`} size="lg">
          {t("Practise this topic")}
        </LinkButton>
        <Button tone="white" size="lg" onClick={props.onAgain}>
          <IconPhone size={20} /> {t("Call again")}
        </Button>
        <LinkButton href={`/material?id=${material.id}`} tone="white" size="lg">
          {t("Back to the map")}
        </LinkButton>
      </div>
      {props.sourcePage !== null && <SourceDrawer material={material} page={props.sourcePage} onClose={() => onSource(null)} />}
    </div>
  );
}

function PointList({ title, points, tone }: { title: string; points: string[]; tone: string }) {
  if (!points.length) return null;
  return (
    <div className={cx("mt-4 rounded-2xl px-4 py-3", tone)}>
      <h2 className="font-bold">{title}</h2>
      <ul className="mt-1 list-disc pl-5">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}
