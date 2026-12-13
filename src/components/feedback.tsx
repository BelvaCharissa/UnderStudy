"use client";

import { useId, useState } from "react";
import { api } from "@/lib/api";
import { useDictation } from "@/lib/speech";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { pickPages } from "@/lib/topics";
import type { Citation, Grade, Material, MixUp, Question, Retelling } from "@/lib/types";
import { IconAlert, IconCheckCircle, IconMic, IconQuote, IconRefresh, IconSpark } from "./icons";
import { QuoteCard, SourceDrawer } from "./source";
import { Button, Card, Spinner, cx } from "./ui";

/** One checked line of the material in small print. Tapping it opens the page around it. */
export function QuoteLine({ citation, material }: { citation?: Citation | null; material: Material }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!citation?.verified || !citation.quote) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title={t("Read in context")} className="mt-1 flex gap-1.5 py-1 text-left text-sm text-ink-soft transition hover:text-ink">
        <IconQuote size={15} className="mt-0.5 shrink-0 text-orange-deep" />
        <span>
          “{citation.quote}”{" "}
          <span className="whitespace-nowrap font-bold underline">
            {material.kind === "pdf" || material.kind === "sample" ? t("p.") : "§"} {citation.page}
          </span>
        </span>
      </button>
      {open && <SourceDrawer material={material} page={citation.page} quote={citation.quote} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Things the learner said that their material contradicts, each with the line that proves it. */
export function MixUps({ items, material }: { items: MixUp[]; material: Material }) {
  const t = useT();
  if (!items.length) return null;
  return (
    <Card className="bg-sun-soft">
      <p className="flex items-center gap-2 t-head">
        <IconAlert className="text-orange-deep" /> {t("Mixed up")}
      </p>
      <p className="mb-3 text-sm text-ink-soft">{t("Your material says something else here.")}</p>
      <ul className="space-y-3">
        {items.map((m, i) => (
          <li key={i} className="rounded-2xl bg-white p-4">
            <p>
              <b>{t("You said:")}</b> {m.said}
            </p>
            <p className="mt-1">
              <b className="text-leaf-deep">{t("Your material says:")}</b> {m.material}
            </p>
            <QuoteLine citation={m.citation} material={material} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Most explanations of one idea before the button goes away. */
const MAX_RETELLINGS = 4;

/** One missed idea, with a button that explains it in another way each time. */
export function MissedPoint({ point, proof, question, answer, material }: { point: string; proof?: Citation | null; question: Question; answer: string; material: Material }) {
  const t = useT();
  const language = useStore((s) => s.settings.language);
  const [told, setTold] = useState<Retelling[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function tell() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.retell({
        question: question.prompt,
        point: point.slice(0, 600),
        answer,
        seen: told.map((x) => x.text.slice(0, 2000)),
        pages: pickPages(material, question.topicId),
        language,
      });
      setTold((x) => [...x, r.data]);
    } catch (e) {
      setError(t((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <div className="flex gap-2">
        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-cherry" aria-hidden="true" />
        <span>
          {point}
          <QuoteLine citation={proof} material={material} />
        </span>
      </div>
      {told.map((r, i) => (
        <div key={i} className="ml-4 mt-2 animate-rise rounded-2xl bg-brand-soft p-4">
          <p className="prose-read whitespace-pre-wrap leading-relaxed">{r.text}</p>
          {r.citation.quote !== proof?.quote && <QuoteLine citation={r.citation} material={material} />}
        </div>
      ))}
      {error && (
        <p role="alert" className="ml-4 mt-2 text-sm font-semibold text-cherry-deep">
          {error}
        </p>
      )}
      {told.length < MAX_RETELLINGS && (
        <Button tone="white" size="sm" onClick={tell} disabled={busy} className="ml-4 mt-2 bg-brand-soft shadow-none!">
          {busy ? <Spinner className="h-4! w-4!" /> : <IconSpark size={17} />} {busy ? t("Finding another way…") : told.length ? t("Explain it another way") : t("Explain this to me")}
        </Button>
      )}
    </li>
  );
}

/** "I don't agree with this mark": the learner says why, and the same answer is read again. */
export function SecondLook({ grade, onAsk }: { grade: Grade; onAsk: (reason: string) => Promise<void> }) {
  const t = useT();
  const id = useId();
  const language = useStore((s) => s.settings.language);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dict = useDictation(language, (x) => setReason((v) => (v ? v + " " : "") + x));

  if (grade.secondLook) {
    const raised = grade.score > grade.secondLook.from;
    return (
      <div role="status" className={cx("flex gap-3 rounded-2xl p-4 animate-rise", raised ? "bg-leaf-soft" : "bg-white shadow-[var(--shadow-soft)]")}>
        {raised ? <IconCheckCircle className="shrink-0 text-leaf-deep" /> : <IconRefresh className="shrink-0 text-ink-soft" />}
        <div>
          <p className="font-bold">{raised ? t("Your mark went from {0} to {1}", grade.secondLook.from, grade.score) : t("Second look done: your mark stays at {0}", grade.score)}</p>
          <p className="prose-read mt-0.5">{grade.secondLook.note}</p>
        </div>
      </div>
    );
  }
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-full bg-white/85 px-4 text-sm font-bold text-ink-soft transition hover:bg-white hover:text-ink">
        {t("I don’t agree with this mark")}
      </button>
    );
  return (
    <form
      className="card p-5 animate-rise"
      onSubmit={async (e) => {
        e.preventDefault();
        if (reason.trim().length < 3 || busy) return;
        dict.stop();
        setBusy(true);
        setError(null);
        try {
          await onAsk(reason.trim());
        } catch (err) {
          setError(t((err as Error).message));
          setBusy(false);
        }
      }}
    >
      <label htmlFor={id} className="font-bold">
        {t("What did the mark miss?")}
      </label>
      <p className="text-sm text-ink-soft">{t("Studdy reads your answer again with your reason next to it. A second look never lowers your mark.")}</p>
      <textarea
        id={id}
        autoFocus
        rows={3}
        maxLength={1000}
        value={dict.listening && dict.interim ? `${reason} ${dict.interim}` : reason}
        onChange={(e) => setReason(e.target.value)}
        disabled={busy}
        placeholder={t("For example: I did say that, in other words…")}
        className="field mt-2 w-full p-4"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-cherry-deep">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {dict.supported && (
          <Button type="button" size="sm" tone={dict.listening ? "cherry" : "white"} onClick={dict.listening ? dict.stop : dict.start} aria-pressed={dict.listening} disabled={busy}>
            <IconMic size={18} /> {dict.listening ? t("Stop") : t("Speak")}
          </Button>
        )}
        <Button type="button" size="sm" tone="ghost" onClick={() => setOpen(false)} disabled={busy}>
          {t("Cancel")}
        </Button>
        <Button type="submit" size="sm" className="ml-auto" disabled={busy || reason.trim().length < 3}>
          {busy ? t("Reading your answer again…") : t("Take a second look")}
        </Button>
      </div>
    </form>
  );
}

/** Shown when the AI can't mark an answer: the learner compares it with the key points. */
export function SelfMark({ question, answer, material, onSave, onRetry }: { question: Question; answer: string; material: Material; onSave: (ticked: boolean[]) => void; onRetry: () => void }) {
  const t = useT();
  const [ticked, setTicked] = useState<boolean[]>(() => question.rubric.map(() => false));
  return (
    <div className="space-y-4 animate-rise">
      <Card>
        <p className="t-title">{t("Studdy can’t mark this right now")}</p>
        <p className="mt-1 text-ink-soft">{t("You can mark it yourself: tick every key point that is in your answer.")}</p>
        <div className="mt-4 rounded-2xl bg-paper p-4">
          <p className="mb-1 text-sm font-bold text-ink-soft">{t("You wrote")}</p>
          <p className="whitespace-pre-wrap">{answer}</p>
        </div>
        <fieldset className="mt-4">
          <legend className="font-bold">{t("Key points")}</legend>
          {question.rubric.map((point, i) => (
            <label key={i} className="flex cursor-pointer items-start gap-3 py-2">
              <input type="checkbox" checked={ticked[i]} onChange={() => setTicked((x) => x.map((v, j) => (j === i ? !v : v)))} className="mt-0.5 h-6 w-6 shrink-0 accent-leaf-deep" />
              {point}
            </label>
          ))}
        </fieldset>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button tone="leaf" onClick={() => onSave(ticked)}>
            {t("Save my mark")}
          </Button>
          <Button tone="white" onClick={onRetry}>
            <IconRefresh size={18} /> {t("Ask Studdy again")}
          </Button>
        </div>
      </Card>
      <QuoteCard citation={question.citation} material={material} />
    </div>
  );
}
