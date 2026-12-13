"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useMaterial } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import type { Citation, TutorReply } from "@/lib/types";
import { useDictation, speak } from "@/lib/speech";
import { Loading } from "@/components/shell";
import { Mascot } from "@/components/mascot";
import { QuoteCard } from "@/components/source";
import { Button, LinkButton, cx } from "@/components/ui";
import { IconAlert, IconArrowLeft, IconArrowRight, IconMic, IconSpeaker } from "@/components/icons";
import { useT } from "@/lib/i18n";
import { bm25, chunkPages } from "@/lib/text";

type Msg = { role: "user"; text: string } | { role: "tutor"; reply: TutorReply } | { role: "error"; text: string; passages: Citation[] };

export function AskView() {
  const t = useT();
  const id = useSearchParams().get("id");
  const ready = useStore((s) => s.ready);
  const language = useStore((s) => s.settings.language);
  const readAloud = useStore((s) => s.settings.readAloud);
  const material = useMaterial(id);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const dict = useDictation(language, (t) => setText((v) => (v ? v + " " : "") + t));

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  if (!ready) return <Loading />;
  if (!material)
    return (
      <div className="px-4 py-20 text-center">
        <LinkButton href="/home">{t("Back home")}</LinkButton>
      </div>
    );

  async function send(q: string) {
    const question = q.trim();
    if (!question || busy || !material) return;
    setText("");
    const history = msgs.flatMap((m): { role: "user" | "tutor"; text: string }[] =>
      m.role === "user" ? [{ role: "user" as const, text: m.text }] : m.role === "tutor" ? [{ role: "tutor" as const, text: m.reply.answer }] : [],
    );
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setBusy(true);
    try {
      const r = await api.ask({ question, pages: material.pages, topics: material.topics.map((t) => t.title), language, history });
      setMsgs((m) => [...m, { role: "tutor", reply: r.data }]);
      if (readAloud) speak(r.data.answer, language);
    } catch (e) {
      // Without the AI the learner still gets the passages that match best.
      const passages = bm25(question, chunkPages(material.pages, 350), 2)
        .filter((h) => h.score > 0)
        .map((h) => ({ page: h.chunk.page, quote: h.chunk.text, verified: true }));
      setMsgs((m) => [...m, { role: "error", passages, text: e instanceof ApiError ? t(e.message) : t("Something went wrong.") }]);
    } finally {
      setBusy(false);
    }
  }

  const suggestions = material.topics.slice(0, 3).map((topic) => t("Can you explain {0}?", topic.title));

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-3xl flex-col px-5 py-5 sm:px-8 lg:min-h-dvh lg:py-10">
      <Link href={`/material?id=${material.id}`} className="mb-4 inline-flex min-h-10 w-fit max-w-full items-center gap-1 truncate rounded-full bg-white/85 px-4 font-bold text-ink-soft hover:text-ink">
        <IconArrowLeft size={18} /> {material.title}
      </Link>
      <h1 className="t-large">{t("Ask Studdy")}</h1>
      <p className="mt-1 text-ink-soft">{t("Answers come only from “{0}”. If it isn’t in there, the tutor will say so.", material.title)}</p>

      <div className="mt-6 flex-1 space-y-4" aria-live="polite">
        {msgs.length === 0 && (
          <div className="flex flex-col items-center gap-3 text-center">
            <Mascot cycle={["detective", "think"]} size={230} priority className="max-sm:h-44! max-sm:w-44!" />
            <p className="t-title rounded-full bg-white/90 px-5 py-2">{t("What would you like to understand?")}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className="min-h-11 rounded-full bg-white px-5 font-bold text-brand shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 active:scale-95">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[85%] rounded-3xl rounded-br-lg bg-brand px-5 py-3 text-white font-semibold">{m.text}</p>
            </div>
          ) : m.role === "error" ? (
            <div key={i} className="max-w-[95%] space-y-3">
              <div role="alert" className="flex items-start gap-2 rounded-2xl bg-cherry-soft p-4 font-semibold">
                <IconAlert className="shrink-0 text-cherry-deep" />
                <span>
                  {m.text} {m.passages.length > 0 && t("Until then, these passages match your question best:")}
                </span>
              </div>
              {m.passages.map((c, j) => (
                <QuoteCard key={j} citation={c} material={material} label={t("Closest passage")} />
              ))}
            </div>
          ) : m.reply.covered ? (
            <div key={i} className="max-w-[95%] space-y-3 rounded-3xl rounded-bl-lg bg-white p-5 shadow-[var(--shadow-soft)] animate-rise">
              <div className="flex items-start gap-3">
                <Mascot pose="detective" size={56} className="shrink-0" />
                <p className="prose-read flex-1 whitespace-pre-wrap leading-relaxed">{m.reply.answer}</p>
                <button onClick={() => speak(m.reply.answer, language)} aria-label={t("Read answer aloud")} className="rounded-full p-2 text-ink-soft hover:bg-ink/5">
                  <IconSpeaker size={20} />
                </button>
              </div>
              {m.reply.citations.map((c, j) => (
                <QuoteCard key={j} citation={c} material={material} label={t("Source")} />
              ))}
            </div>
          ) : (
            <div key={i} className="max-w-[95%] rounded-3xl rounded-bl-lg bg-white p-5 shadow-[var(--shadow-soft)] animate-rise">
              <div className="flex items-start gap-3">
                <Mascot pose="dizzy" size={72} className="shrink-0" />
                <div>
                  <p className="font-display text-lg font-bold">{t("Not in your material")}</p>
                  <p className="prose-read mt-1 leading-relaxed">{m.reply.answer}</p>
                  <p className="mt-2 text-sm text-ink-soft">{t("The tutor only answers from what you added, so it won’t guess.")}</p>
                  {m.reply.nearbyTopics.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.reply.nearbyTopics.map((near) => {
                        const topic = material.topics.find((x) => x.title === near);
                        return topic ? (
                          <Link
                            key={near}
                            href={`/practice?id=${material.id}&mode=topic&topic=${topic.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-bold"
                          >
                            {t("Closest topic: {0}", near)} <IconArrowRight size={15} />
                          </Link>
                        ) : (
                          <span key={near} className="rounded-full bg-white px-3 py-1.5 text-sm font-bold">{t("Closest topic: {0}", near)}</span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ),
        )}
        {busy && (
          <div className="flex items-center gap-3" role="status">
            <Mascot pose="detective" size={72} />
            <span className="rounded-full bg-white/90 px-4 py-2 font-bold">{t("Looking through your material…")}</span>
          </div>
        )}
        <div ref={end} />
      </div>

      <form
        className="sticky bottom-24 mt-6 flex items-end gap-2 rounded-[2rem] bg-white p-2 shadow-[var(--shadow-lift)] lg:bottom-6"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <label className="sr-only" htmlFor="ask-input">
          {t("Your question")}
        </label>
        <textarea
          id="ask-input"
          rows={1}
          value={dict.listening && dict.interim ? `${text} ${dict.interim}` : text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
          placeholder={t("Your question")}
          className="field-sizing-content max-h-40 min-h-12 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 max-sm:text-sm/6"
        />
        {dict.supported && (
          <button
            type="button"
            onClick={dict.listening ? dict.stop : dict.start}
            aria-label={dict.listening ? t("Stop dictation") : t("Speak your question")}
            aria-pressed={dict.listening}
            className={cx("flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition active:scale-90", dict.listening ? "bg-cherry animate-pulse" : "bg-ink/5 hover:bg-ink/10")}
          >
            <IconMic />
          </button>
        )}
        <Button type="submit" disabled={busy || !text.trim()} className="shrink-0">
          {t("Ask")}
        </Button>
      </form>
    </div>
  );
}
