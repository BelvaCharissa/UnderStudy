"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useMaterial, useProgress } from "@/lib/hooks";
import { updateProfile, useStore } from "@/lib/store";
import { readKey } from "@/lib/path";
import { guessTextLanguage, useNarrator } from "@/lib/speech";
import { splitSentences } from "@/lib/text";
import type { Citation, Material, Topic } from "@/lib/types";
import { LanguagePicker, Loading } from "@/components/shell";
import { Mascot } from "@/components/mascot";
import { SourceDrawer } from "@/components/source";
import { Button, LinkButton, Segmented, StatusChip, cx } from "@/components/ui";
import { IconArrowLeft, IconBook, IconCheckCircle, IconFile, IconHeadphones, IconNext, IconPause, IconPlay, IconPrev, IconRefresh, IconSpark } from "@/components/icons";
import { useT } from "@/lib/i18n";

type Mode = "explain" | "original";

interface Segment {
  text: string;
  lang: string;
  /** paragraph the sentence belongs to */
  group: number;
}

/** One line of the read-then-practise checklist. */
function Step({ n, done, active, title, body }: { n: number; done: boolean; active: boolean; title: string; body: string }) {
  return (
    <li className="flex gap-3">
      <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold", done ? "bg-leaf-deep text-white" : active ? "bg-brand text-white" : "bg-ink/8 text-ink-soft")}>{done ? <IconCheckCircle size={20} /> : n}</span>
      <span>
        <b className="t-head block">{title}</b>
        <span className="text-sm text-ink-soft">{body}</span>
      </span>
    </li>
  );
}

export function ListenView() {
  const t = useT();
  const params = useSearchParams();
  const ready = useStore((s) => s.ready);
  const material = useMaterial(params.get("id"));
  const topicId = params.get("topic");
  if (!ready) return <Loading label={t("Getting your audio ready")} />;
  const topic = material?.topics.find((t) => t.id === topicId) ?? material?.topics[0];
  if (!material || !topic)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
        <Mascot mood="hmm" size={110} />
        <h1 className="font-display text-2xl">{t("We can’t find that topic")}</h1>
        <LinkButton href="/home">{t("Back home")}</LinkButton>
      </div>
    );
  return <Player key={material.id + topic.id} material={material} topic={topic} />;
}

function Player({ material, topic }: { material: Material; topic: Topic }) {
  const t = useT();
  const router = useRouter();
  const language = useStore((s) => s.settings.language);
  const readTopics = useStore((s) => s.profile.readTopics) ?? [];
  const progress = useProgress(material);
  const [mode, setMode] = useState<Mode>("explain");
  const [rate, setRate] = useState("1");
  const [parts, setParts] = useState<{ text: string; citation: Citation }[] | null>(null);
  const [partsLang, setPartsLang] = useState(language);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sourcePage, setSourcePage] = useState<number | null>(null);
  const pages = useMemo(
    () => material.pages.filter((p) => p.n >= topic.pageStart && p.n <= topic.pageEnd && p.text.trim()),
    [material, topic],
  );
  const unit = material.kind === "pdf" || material.kind === "sample" ? "p." : "§";

  // Fetch the spoken explanation (again when the language changes).
  const requested = useRef<string | null>(null);
  useEffect(() => {
    if (mode !== "explain") return;
    const key = `${topic.id}:${language}`;
    if (requested.current === key) return;
    requested.current = key;
    setLoading(true);
    setError(null);
    api
      .explain({ topic: { title: topic.title, summary: topic.summary }, pages: pages.length ? pages : material.pages.slice(0, 3), language })
      .then((r) => {
        setParts(r.data.parts);
        setPartsLang(language);
      })
      .catch((e) => setError(e instanceof ApiError ? t(e.message) : t("We couldn’t make the audio explanation.")))
      .finally(() => setLoading(false));
  }, [mode, topic, language, pages, material, t]);

  const segments: Segment[] = useMemo(() => {
    if (mode === "explain") {
      return (parts ?? []).flatMap((p, g) => splitSentences(p.text).map((text) => ({ text, lang: partsLang, group: g })));
    }
    return pages.flatMap((p, g) => {
      const lang = guessTextLanguage(p.text);
      return splitSentences(p.text.replace(/\s+/g, " ")).map((text) => ({ text, lang, group: g }));
    });
  }, [mode, parts, partsLang, pages]);

  const narrator = useNarrator(segments, Number(rate));
  const current = segments[narrator.index];
  const activeRef = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [narrator.index]);

  const groups = useMemo(() => {
    const m: { group: number; items: { seg: Segment; i: number }[] }[] = [];
    segments.forEach((seg, i) => {
      const last = m[m.length - 1];
      if (last && last.group === seg.group) last.items.push({ seg, i });
      else m.push({ group: seg.group, items: [{ seg, i }] });
    });
    return m;
  }, [segments]);

  const pct = segments.length ? ((narrator.index + (narrator.playing ? 0.5 : 0)) / segments.length) * 100 : 0;
  const minutes = Math.max(1, Math.round(segments.reduce((a, s) => a + s.text.split(/\s+/).length, 0) / (150 * Number(rate))));
  const index = material.topics.findIndex((t) => t.id === topic.id);
  const next = material.topics[index + 1];
  const status = progress.find((p) => p.topicId === topic.id)?.status ?? "new";

  const key = readKey(material.id, topic.id);
  const read = readTopics.includes(key) || status !== "new";

  function practise() {
    if (!readTopics.includes(key)) updateProfile({ readTopics: [...readTopics, key] });
    router.push(`/practice?id=${material.id}&mode=lesson&topic=${topic.id}`);
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 px-5 py-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:py-8">
      <div className="min-w-0">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link href={`/material?id=${material.id}`} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-white/85 px-4 font-bold text-ink-soft hover:text-ink">
            <IconArrowLeft size={18} />{" "}{t("Path")}
          </Link>
          <LanguagePicker compact />
        </div>

        {/* player */}
        <section className="card p-4 sm:p-5" aria-label={t("Audio player")}>
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <Mascot pose={loading ? "think" : narrator.playing ? "dance" : "wave"} size={168} priority className="max-sm:h-24! max-sm:w-24!" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 t-foot text-brand">
                <IconHeadphones size={16} />{" "}{t("Read or listen · Topic {0} of {1}", index + 1, material.topics.length)}
              </p>
              <h1 className="mt-1 t-large max-sm:text-2xl">{topic.title}</h1>
              <p className="mt-1 text-sm text-ink-soft">{t("{0} · about {1} min", material.title, minutes)}</p>
            </div>
          </div>

          <Segmented
            className="mt-4"
            label={t("What to listen to")}
            value={mode}
            onChange={(v) => {
              narrator.pause();
              setMode(v);
            }}
            options={[
              { value: "explain", label: t("Studdy explains"), icon: <IconSpark size={18} /> },
              { value: "original", label: t("My material"), icon: <IconBook size={18} /> },
            ]}
          />

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t("Listening progress")}>
            <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => narrator.jump(narrator.index - 1)}
                disabled={!segments.length}
                aria-label={t("Previous sentence")}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-paper text-ink-soft transition hover:bg-brand-soft active:scale-90 disabled:opacity-40"
              >
                <IconPrev size={20} />
              </button>
              <button
                onClick={() => (narrator.playing ? narrator.pause() : narrator.play())}
                disabled={!segments.length || !narrator.supported}
                aria-label={narrator.playing ? t("Pause") : t("Play")}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-white shadow-[var(--shadow-lift)] transition hover:scale-105 active:scale-90 disabled:opacity-50"
              >
                {narrator.playing ? <IconPause size={28} /> : <IconPlay size={28} />}
              </button>
              <button
                onClick={() => narrator.jump(narrator.index + 1)}
                disabled={!segments.length}
                aria-label={t("Next sentence")}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-paper text-ink-soft transition hover:bg-brand-soft active:scale-90 disabled:opacity-40"
              >
                <IconNext size={20} />
              </button>
            </div>
            <div className="w-full sm:w-72">
              <Segmented
                label={t("Speed")}
                value={rate}
                onChange={(v) => {
                  setRate(v);
                }}
                options={[
                  { value: "0.8", label: "0.8×" },
                  { value: "1", label: "1×" },
                  { value: "1.25", label: "1.25×" },
                  { value: "1.5", label: "1.5×" },
                ]}
              />
            </div>
          </div>
          {!narrator.supported && <p className="mt-3 text-sm font-bold text-cherry-deep">{t("Your browser can’t read text aloud. Try Chrome, Edge or Safari.")}</p>}
          {narrator.playing && current && <p className="sr-only" aria-live="polite">{current.text}</p>}
        </section>

        {/* transcript */}
        <section className="mt-4 card p-4 sm:p-5" aria-label={t("Transcript")}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="t-head">{t("Transcript")}</h2>
            <span className="text-xs font-bold text-ink-faint">{t("Tap a sentence to start there")}</span>
          </div>
          {mode === "explain" && loading && (
            <div className="flex flex-col items-center gap-2 py-10 text-center" role="status">
              <Mascot pose="juggle" size={130} />
              <p className="font-bold">{t("Studdy is preparing an explanation of “{0}”…", topic.title)}</p>
              <p className="text-sm text-ink-soft">{t("Using only {0} {1}–{2} of your material", unit, topic.pageStart, topic.pageEnd)}</p>
            </div>
          )}
          {mode === "explain" && error && !loading && (
            <div className="flex flex-col items-center gap-3 py-8 text-center" role="alert">
              <p className="font-bold">{error}</p>
              <Button
                tone="white"
                onClick={() => {
                  requested.current = null;
                  setParts(null);
                  setMode("original");
                  setTimeout(() => setMode("explain"), 0);
                }}
              >
                <IconRefresh size={18} />{" "}{t("Try again")}
              </Button>
            </div>
          )}
          {!(mode === "explain" && (loading || error)) && (
            <div className="flex flex-col gap-3">
              {groups.map((g) => {
                const part = mode === "explain" ? parts?.[g.group] : undefined;
                const page = mode === "explain" ? part?.citation.page : pages[g.group]?.n;
                return (
                  <div key={g.group}>
                    <p className="prose-read leading-relaxed">
                      {g.items.map(({ seg, i }) => (
                        <span
                          key={i}
                          ref={i === narrator.index ? activeRef : undefined}
                          onClick={() => narrator.jump(i)}
                          className={cx(
                            "cursor-pointer rounded-md px-0.5 transition-colors",
                            i === narrator.index ? "bg-sun-soft text-ink shadow-[inset_0_-3px_0_var(--color-sun)]" : i < narrator.index ? "text-ink" : "text-ink-soft hover:text-ink",
                          )}
                        >
                          {seg.text}{" "}
                        </span>
                      ))}
                    </p>
                    {page !== undefined && (
                      <button
                        onClick={() => setSourcePage(page)}
                        className="mt-1 inline-flex items-center gap-1 rounded-full bg-sky-soft px-2.5 py-1 text-xs font-bold text-sky-deep hover:bg-sky-soft"
                      >
                        {part?.citation.verified ? <IconCheckCircle size={14} className="text-leaf-deep" /> : <IconFile size={14} />}
                        {unit} {page}
                        {part?.citation.verified ? t(" · quote checked") : ""}
                      </button>
                    )}
                  </div>
                );
              })}
              {segments.length > 0 && (
                <div className="mt-4 flex flex-col items-center gap-3 border-t-2 border-line pt-6 text-center">
                  <p className="t-title">{t("That’s the whole topic")}</p>
                  <Button size="lg" onClick={practise}>
                    {t("I’ve got it, start practice")}
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
        <div className="card p-5">
          <ol className="flex flex-col gap-3">
            <Step n={1} done={read} active={!read} title={t("Read or listen")} body={t("Read the text, or let Studdy read it to you.")} />
            <Step n={2} done={status !== "new"} active={read} title={t("Practise")} body={t("Four questions on what you just learned.")} />
          </ol>
          {read ? (
            <Button onClick={practise} className="mt-4 w-full">
              {t("Practise this topic")}
            </Button>
          ) : (
            <p className="mt-4 rounded-2xl bg-brand-soft px-4 py-3 text-sm font-bold text-brand-deep">{t("Practice opens at the end of the text.")}</p>
          )}
          {status !== "new" && <StatusChip status={status} className="mt-3" />}
        </div>
        {next && (
          <Link href={`/listen?id=${material.id}&topic=${next.id}`} className="flex items-center gap-3 card p-4 hover:bg-paper">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-sky-deep">
              <IconHeadphones size={22} />
            </span>
            <span className="min-w-0">
              <span className="block t-foot text-ink-soft">{t("Up next")}</span>
              <span className="block truncate font-bold">{next.title}</span>
            </span>
          </Link>
        )}
        <div className="flex flex-col items-center text-center">
          <Mascot pose="sleep" size={150} />
          <p className="rounded-2xl bg-white/85 px-4 py-2 text-sm font-bold">{t("Too tired to read? Just listen, the text follows along.")}</p>
        </div>
      </aside>

      {sourcePage !== null && <SourceDrawer material={material} page={sourcePage} onClose={() => setSourcePage(null)} />}
    </div>
  );
}
