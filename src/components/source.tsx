"use client";

import { useEffect, useRef, useState } from "react";
import type { Citation, Material } from "@/lib/types";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { IconCheckCircle, IconClose, IconFile, IconLanguage, IconQuote } from "./icons";
import { Button, cx } from "./ui";
import { useT } from "@/lib/i18n";

/** A quote from the learner's material, with page number and a way to see the whole page. */
export function QuoteCard({
  citation,
  material,
  label,
  className = "",
}: {
  citation: Citation;
  material: Material;
  label?: string;
  className?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const language = useStore((s) => s.settings.language);
  const [translated, setTranslated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unit = material.kind === "pdf" || material.kind === "sample" ? t("Page") : t("Section");

  return (
    <>
      <div className={cx("rounded-2xl bg-sun-soft p-4", className)}>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm font-bold">
          <IconQuote size={18} className="text-orange-deep" />
          <span>{label ?? t("From your material")}</span>
          <span className="rounded-full bg-white px-2 py-0.5">
            {unit} {citation.page}
          </span>
          {citation.verified && citation.quote && (
            <span className="inline-flex items-center gap-1 text-leaf-deep">
              <IconCheckCircle size={15} />{" "}{t("Quote checked")}
            </span>
          )}
        </div>
        {citation.quote ? (
          <blockquote className="prose-read text-[1.02rem] leading-relaxed">“{citation.quote}”</blockquote>
        ) : (
          <p className="text-sm text-ink-soft">{t("See the page for the relevant passage.")}</p>
        )}
        {translated && (
          <p className="mt-2 border-t border-sun/50 pt-2 text-sm text-ink-soft">
            <span className="font-bold">{t("Translation:")}</span> {translated}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button tone="white" size="sm" onClick={() => setOpen(true)}>
            <IconFile size={17} />{" "}{t("Open")}{" "}{unit.toLowerCase()} {citation.page}
          </Button>
          {citation.quote && language !== "en" && !translated && (
            <Button
              tone="ghost"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api.translate({ texts: [citation.quote], language });
                  setTranslated(r.data[0]);
                } catch {
                  setTranslated(null);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <IconLanguage size={17} /> {busy ? t("Translating…") : t("Translate quote")}
            </Button>
          )}
        </div>
      </div>
      {open && <SourceDrawer material={material} page={citation.page} quote={citation.quote} onClose={() => setOpen(false)} />}
    </>
  );
}

export function SourceDrawer({
  material,
  page,
  quote,
  onClose,
}: {
  material: Material;
  page: number;
  quote?: string;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [n, setN] = useState(page);
  const p = material.pages.find((x) => x.n === n);
  const unit = material.kind === "pdf" || material.kind === "sample" ? t("Page") : t("Section");

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    d?.addEventListener("cancel", onCancel);
    return () => d?.removeEventListener("cancel", onCancel);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      aria-label={t("{0} {1} of {2}", unit, n, material.title)}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-xl bg-paper p-0 text-ink backdrop:bg-ink/40 sm:rounded-l-3xl"
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink-soft">{material.title}</p>
            <p className="font-display text-xl font-bold">
              {unit} {n} <span className="text-base font-semibold text-ink-soft">{t("of {0}", material.pages.length)}</span>
            </p>
          </div>
          <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/5 hover:bg-ink/10" aria-label={t("Close")}>
            <IconClose />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {material.kind === "sample" && material.source && (
            <a href={`${material.source}#page=${n}`} target="_blank" rel="noreferrer" className="mb-4 inline-flex text-sm font-bold text-sky-deep underline">
              {t("Open the original PDF at this page")}
            </a>
          )}
          <div className="prose-read whitespace-pre-wrap rounded-2xl bg-white p-5 leading-relaxed shadow-[var(--shadow-soft)]">
            {p ? <Highlighted text={p.text} quote={n === page ? quote : undefined} /> : t("This page has no text.")}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
          <Button tone="white" size="sm" disabled={n <= (material.pages[0]?.n ?? 1)} onClick={() => setN(n - 1)}>
            {t("Previous")}
          </Button>
          <Button tone="white" size="sm" disabled={n >= (material.pages.at(-1)?.n ?? 1)} onClick={() => setN(n + 1)}>
            {t("Next")}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Highlight the quote inside the page text (tolerant of whitespace and punctuation differences). */
function Highlighted({ text, quote }: { text: string; quote?: string }) {
  if (!quote) return <>{text}</>;
  // Map normalised positions back to the original text.
  const map: number[] = [];
  let normText = "";
  let prevSpace = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/[\p{L}\p{N}]/u.test(ch)) {
      normText += ch.toLowerCase();
      map.push(i);
      prevSpace = false;
    } else if (!prevSpace) {
      normText += " ";
      map.push(i);
      prevSpace = true;
    }
  }
  const q = norm(quote);
  const at = q ? normText.indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  const start = map[at];
  const end = (map[at + q.length - 1] ?? text.length - 1) + 1;
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded bg-sun px-0.5 text-ink" ref={(el) => el?.scrollIntoView({ block: "center" })}>
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}
