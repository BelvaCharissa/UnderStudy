"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { extractPdf, imageFileToJpeg, MAX_PDF_BYTES, MAX_PDF_PAGES, renderPages } from "@/lib/pdf";
import { createMaterial, type Article } from "@/lib/library";
import { STARTERS } from "@/lib/sample";
import { useStore } from "@/lib/store";
import { textToSections } from "@/lib/text";
import type { Material, MaterialKind, Page } from "@/lib/types";
import { getLanguage } from "@/lib/languages";
import { Mascot, type Pose } from "@/components/mascot";
import { PageHeader } from "@/components/shell";
import { TopicSearch } from "@/components/topic-search";
import Image from "next/image";
import { Button, Card, cx } from "@/components/ui";
import { Art, type ArtName } from "@/components/art";
import { IconAlert, IconCamera, IconCheckCircle, IconShield, IconSpark } from "@/components/icons";
import { useT } from "@/lib/i18n";

type Source = "pdf" | "text" | "web" | "photo";

const SOURCES: { value: Source; label: string; hint: string; art: ArtName; pose: Pose }[] = [
  { value: "pdf", label: "PDF", hint: "Slides, handouts", art: "pdf", pose: "papers" },
  { value: "photo", label: "Photo", hint: "Handwritten notes", art: "camera", pose: "detective" },
  { value: "text", label: "Text", hint: "Paste anything", art: "notes", pose: "highlight" },
  { value: "web", label: "Web", hint: "Article or topic", art: "globe", pose: "hero" },
];

/** Loads one of the bundled sample files, so anyone can test a source without their own material. */
async function sampleFile(path: string, name: string, type: string) {
  const res = await fetch(path);
  if (!res.ok) throw new Error("The example could not be loaded. Please try again.");
  return new File([await res.blob()], name, { type });
}

function ExampleButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-sun px-5 font-bold text-ink transition hover:brightness-105 active:scale-95 disabled:opacity-50">
      <IconSpark size={18} /> {children}
    </button>
  );
}

interface Draft {
  kind: MaterialKind;
  title: string;
  pages: Page[];
  scannedPages: number[];
  source?: string;
  subject?: string;
  totalPages?: number;
  doc?: unknown;
}

export function AddView() {
  const t = useT();
  const router = useRouter();
  const language = useStore((s) => s.settings.language);
  const count = useStore((s) => s.materials.length);
  const [source, setSource] = useState<Source>("pdf");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<Material | null>(null);

  const active = SOURCES.find((x) => x.value === source)!;

  async function run<T>(label: string, fn: () => Promise<T>) {
    setBusy(true);
    setError(null);
    setStatus(label);
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? t(e.message) : t("Something went wrong."));
    } finally {
      setBusy(false);
      setStatus(null);
    }
  }

  async function makeTopics() {
    if (!draft) return;
    const pages = draft.pages.filter((p) => p.text.trim().length > 0);
    if (!pages.length) {
      setError(t("We couldn't find any text to study. Try another file, or read the scanned pages first."));
      return;
    }
    await run(t("Finding the topics in your material"), async () => {
      const m = await createMaterial({ ...draft, pages, language, count });
      setAdded(m);
      setDraft(null);
    });
  }

  if (added)
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-5 py-8 text-center sm:py-14" role="status">
        <Mascot pose="trophy" size={230} priority className="max-sm:h-44! max-sm:w-44!" />
        <h1 className="t-large mt-4">{t("It’s on your shelf!")}</h1>
        <p className="mt-2 text-lg text-ink-soft">
          {t("Studdy found {0} topics in this book:", added.topics.length)} <b className="text-ink">{added.title}</b>
        </p>
        <ol className="card mt-5 w-full divide-y divide-line px-5 text-left">
          {added.topics.map((t, i) => (
            <li key={t.id} className="flex items-center gap-3 py-3 font-bold">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm text-white">{i + 1}</span>
              {t.title}
            </li>
          ))}
        </ol>
        <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button size="lg" onClick={() => router.push(`/material?id=${added.id}`)}>
            {t("Start learning")}
          </Button>
          <Button size="lg" tone="white" onClick={() => setAdded(null)}>
            {t("Add another book")}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl px-5 py-5 sm:px-8 lg:py-10">
      <div className="flex items-center justify-between gap-2">
        <PageHeader title={t("Add your material")} subtitle={draft ? t("Check what we found, then make your map.") : t("Pick where it comes from. No material with you? Every option has an example.")} />
        <Mascot pose={busy ? "run" : draft ? "jump" : active.pose} size={168} priority className="max-sm:h-24! max-sm:w-24!" />
      </div>

      {!draft ? (
        <>
          <div role="radiogroup" aria-label={t("Material source")} className="mt-2 grid grid-cols-4 gap-1 sm:gap-4">
            {SOURCES.map((o) => {
              const on = o.value === source;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={busy}
                  onClick={() => {
                    setSource(o.value);
                    setError(null);
                  }}
                  className="group flex flex-col items-center gap-2 text-center"
                >
                  <span
                    className={cx(
                      "flex h-20 w-20 items-center justify-center rounded-full transition duration-200 group-hover:-translate-y-1 group-active:scale-90 sm:h-28 sm:w-28",
                      on ? "bg-white shadow-[var(--shadow-lift)]" : "bg-white/45",
                    )}
                  >
                    <Art name={o.art} size={80} className={cx("h-13 w-13 transition duration-200 sm:h-19 sm:w-19", on && "scale-110 -rotate-3")} />
                  </span>
                  <span className={cx("t-head rounded-full px-3 py-0.5 transition", on ? "bg-ink text-white" : "bg-white/80")}>{t(o.label)}</span>
                  <span className="t-foot hidden sm:block">{t(o.hint)}</span>
                </button>
              );
            })}
          </div>
          <div key={source} className="mt-6 animate-rise">
            {source === "pdf" && <PdfInput busy={busy} run={run} onDraft={setDraft} />}
            {source === "text" && <TextInput onDraft={setDraft} />}
            {source === "web" && <WebInput busy={busy} run={run} onDraft={setDraft} />}
            {source === "photo" && <PhotoInput busy={busy} run={run} onDraft={setDraft} />}
          </div>
        </>
      ) : (
        <DraftReview
          draft={draft}
          setDraft={setDraft}
          busy={busy}
          run={run}
          onBack={() => setDraft(null)}
          onConfirm={makeTopics}
          language={getLanguage(language).native}
        />
      )}

      {status && (
        <Card className="mt-5 flex items-center gap-4" role="status">
          <Mascot pose="think" size={76} />
          <div>
            <p className="font-display text-lg font-bold">{status}…</p>
            <p className="text-sm text-ink-soft">{t("This usually takes a few seconds.")}</p>
          </div>
        </Card>
      )}
      {error && (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl bg-cherry-soft p-4 font-semibold text-ink">
          <IconAlert className="mt-0.5 shrink-0 text-cherry-deep" />
          {error}
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 rounded-2xl bg-white/85 px-4 py-3 text-sm text-ink-soft">
        <IconShield size={18} className="mt-0.5 shrink-0 text-leaf-deep" />
        {t("PDFs are read in your browser. Text is sent to the AI only to make topics, questions and feedback. Your books are saved to your account, and you can delete any material at any time.")}
      </p>
    </div>
  );
}

type Runner = <T>(label: string, fn: () => Promise<T>) => Promise<T | undefined>;

function PdfInput({ busy, run, onDraft }: { busy: boolean; run: Runner; onDraft: (d: Draft) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  async function handle(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      await run(t("Checking"), async () => {
        throw new Error(t("That isn't a PDF. Choose a .pdf file, or use Paste text or Photo."));
      });
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      await run(t("Checking"), async () => {
        throw new Error(t("That PDF is larger than 20 MB. Try a smaller file or split it."));
      });
      return;
    }
    await run(t("Reading your PDF"), async () => {
      const r = await extractPdf(file, (done, total) => setProgress(t("Page {0} of {1}", done, total)));
      setProgress(null);
      onDraft({
        kind: "pdf",
        title: r.title && r.title.length > 3 ? r.title : file.name.replace(/\.pdf$/i, ""),
        pages: r.pages,
        scannedPages: r.scannedPages,
        totalPages: r.totalPages,
        doc: r.doc,
      });
    });
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handle(e.dataTransfer.files[0]);
        }}
        className={cx(
          "flex w-full flex-col items-center gap-3 rounded-card border-[3px] border-dashed px-6 py-10 text-center transition active:scale-[0.99]",
          drag ? "scale-[1.02] border-brand bg-brand-soft" : "border-brand/40 bg-white/90 hover:border-brand hover:bg-white",
        )}
      >
        <span className="flex h-16 w-16 items-center justify-center">
          <Art name="pdf" size={56} />
        </span>
        <span className="t-title">{progress ?? t("Drop a PDF here or choose a file")}</span>
        <span className="text-sm text-ink-soft">{t("Up to {0} pages and 20 MB. Scanned pages can be read with AI.", MAX_PDF_PAGES)}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        aria-label={t("Choose a PDF file")}
        onChange={(e) => {
          handle(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ExampleButton
          disabled={busy}
          onClick={async () => {
            const file = await run(t("Opening the example PDF"), () => sampleFile("/sample/intro-to-machine-learning.pdf", "Introduction to Machine Learning.pdf", "application/pdf"));
            await handle(file);
          }}
        >
          {t("Try a 29-slide example")}
        </ExampleButton>
        <a href="/sample/intro-to-machine-learning.pdf" download className="inline-flex min-h-11 items-center rounded-full bg-white/85 px-4 font-bold text-brand hover:bg-white">
          {t("Download it")}
        </a>
      </div>
    </div>
  );
}

function TextInput({ onDraft }: { onDraft: (d: Draft) => void }) {
  const t = useT();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <Card className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-bold">{t("Title")}</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("For example: Biology chapter 4, Photosynthesis")}
          className="h-12 w-full field px-4"
        />
      </label>
      <label className="block">
        <span className="mb-1 block font-bold">{t("Your notes or text")}</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          placeholder={t("Paste your notes, a chapter, or lecture transcript here.")}
          className="prose-read w-full field p-4 leading-relaxed"
        />
      </label>
      {!text && (
        <ExampleButton
          onClick={() => {
            const example = STARTERS.find((x) => x.subject === "Economics")!;
            setTitle(example.title);
            setText(example.pages.map((p) => p.text).join("\n\n"));
          }}
        >
          {t("Fill in example notes")}
        </ExampleButton>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className={cx("text-sm font-semibold", words && words < 80 ? "text-cherry-deep" : "text-ink-soft")}>{words > 0 && words < 80 ? t("{0} words · add a bit more for good questions", words) : t("{0} words", words)}</span>
        <Button
          disabled={words < 30}
          onClick={() => onDraft({ kind: "text", title: title || "My notes", pages: textToSections(text, 1000), scannedPages: [] })}
        >
          {t("Continue")}
        </Button>
      </div>
    </Card>
  );
}

function WebInput({ busy, run, onDraft }: { busy: boolean; run: Runner; onDraft: (d: Draft) => void }) {
  const t = useT();
  const [url, setUrl] = useState("");

  function read(address: string, article?: Article) {
    run(t("Reading the web page"), async () => {
      const r = await api.fetchUrl({ url: address });
      onDraft({ kind: "web", title: article?.title ?? r.title, pages: r.pages, scannedPages: [], source: address, subject: article ? "Wikipedia" : undefined });
    });
  }

  return (
    <Card className="space-y-6">
      <div>
        <p className="t-head mb-2">{t("Look up a topic")}</p>
        <TopicSearch busy={busy} onPick={(a) => read(a.url, a)} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          read(url.trim());
        }}
      >
        <label className="block">
          <span className="t-head mb-2 block">{t("Or paste a link")}</span>
          <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t("https://en.wikipedia.org/wiki/Photosynthesis")} className="field h-12 w-full px-4" />
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <ExampleButton disabled={busy} onClick={() => setUrl("https://en.wikipedia.org/wiki/Photosynthesis")}>
            {t("Use an example link")}
          </ExampleButton>
          <Button type="submit" disabled={busy || !/^https?:\/\/.+\..+/.test(url.trim())}>
            {t("Read page")}
          </Button>
        </div>
      </form>
      <p className="text-sm text-ink-soft">{t("We keep only the article text. Pages behind a login can’t be read, so paste their text instead.")}</p>
    </Card>
  );
}

function PhotoInput({ busy, run, onDraft }: { busy: boolean; run: Runner; onDraft: (d: Draft) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);

  async function read(files: File[], title = t("Photographed notes")) {
    await run(t("Reading your photos with AI"), async () => {
      const images = await Promise.all(files.map(async (f) => ({ data: await imageFileToJpeg(f), mediaType: "image/jpeg" })));
      const r = await api.ocr({ images });
      onDraft({ kind: "photo", title, pages: r.data.map((text, i) => ({ n: i + 1, text })), scannedPages: [] });
    });
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex w-full flex-col items-center gap-3 rounded-card border-[3px] border-dashed border-brand/40 bg-white/90 px-6 py-10 text-center transition hover:border-brand hover:bg-white active:scale-[0.99]"
      >
        <span className="flex h-16 w-16 items-center justify-center">
          <Art name="camera" size={56} />
        </span>
        <span className="t-title">{t("Take or choose photos")}</span>
        <span className="text-sm text-ink-soft">{t("Printed pages, a whiteboard or handwritten notes. Up to 10 photos.")}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="sr-only"
        aria-label={t("Choose photos of your material")}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []).slice(0, 10);
          e.target.value = "";
          if (!files.length) return;
          read(files);
        }}
      />
      <div className="mt-5 flex items-center gap-5">
        <Image src="/sample/handwritten-notes.jpg" alt={t("Example photo: one page of handwritten notes about the water cycle")} width={108} height={144} className="-rotate-3 rounded-lg border-4 border-white shadow-[var(--shadow-lift)] transition hover:rotate-0 hover:scale-105" />
        <div className="flex flex-col items-start gap-2">
          <p className="rounded-full bg-white/85 px-4 py-1 font-bold">{t("No photo with you?")}</p>
          <ExampleButton
            disabled={busy}
            onClick={async () => {
              const file = await run(t("Opening the example photo"), () => sampleFile("/sample/handwritten-notes.jpg", "water-cycle.jpg", "image/jpeg"));
              if (file) await read([file], "The Water Cycle");
            }}
          >
            {t("Read this example")}
          </ExampleButton>
        </div>
      </div>
    </div>
  );
}

function DraftReview({
  draft,
  setDraft,
  busy,
  run,
  onBack,
  onConfirm,
  language,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  busy: boolean;
  run: Runner;
  onBack: () => void;
  onConfirm: () => void;
  language: string;
}) {
  const t = useT();
  const textPages = draft.pages.filter((p) => p.text.trim().length > 0).length;
  const words = draft.pages.reduce((a, p) => a + (p.text.trim() ? p.text.trim().split(/\s+/).length : 0), 0);
  const unit = draft.kind === "pdf" || draft.kind === "photo" ? "pages" : "sections";
  const truncated = draft.totalPages && draft.totalPages > draft.pages.length;

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <label className="block">
          <span className="mb-1 block font-bold">{t("Title")}</span>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="h-12 w-full field px-4 font-semibold"
          />
        </label>
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft px-3 py-1 text-leaf-deep">
            <IconCheckCircle size={16} /> {unit === "pages" ? t("{0} pages with text", textPages) : t("{0} sections with text", textPages)}
          </span>
          <span className="rounded-full bg-ink/5 px-3 py-1 text-ink-soft">{t("{0} words", words.toLocaleString(t.locale))}</span>
          {truncated && (
            <span className="rounded-full bg-sun-soft px-3 py-1">{t("Only the first {0} of {1} pages are used", draft.pages.length, draft.totalPages ?? draft.pages.length)}</span>
          )}
        </div>

        {draft.scannedPages.length > 0 && (
          <div className="rounded-2xl bg-sky-soft p-4">
            <p className="font-bold">{t("{0} pages look scanned or image-only.", draft.scannedPages.length)}</p>
            <p className="mt-1 text-sm text-ink-soft">{t("AI can read the text in these pages, including handwriting. Up to 10 pages at a time.")}</p>
            <Button
              tone="sky"
              size="sm"
              className="mt-3"
              disabled={busy}
              onClick={() =>
                run(t("Reading scanned pages with AI"), async () => {
                  const imgs = await renderPages(draft.doc, draft.scannedPages);
                  const r = await api.ocr({ images: imgs.map((i) => ({ data: i.data, mediaType: "image/jpeg" })) });
                  const byPage = new Map(imgs.map((im, i) => [im.n, r.data[i] ?? ""]));
                  setDraft({
                    ...draft,
                    pages: draft.pages.map((p) => (byPage.has(p.n) ? { ...p, text: byPage.get(p.n)! } : p)),
                    scannedPages: draft.scannedPages.filter((n) => !byPage.has(n)),
                  });
                })
              }
            >
              <IconCamera size={17} />{" "}{t("Read scanned pages")}
            </Button>
          </div>
        )}

        <details className="rounded-2xl bg-paper p-4">
          <summary className="cursor-pointer font-bold">{t("Preview the text we found")}</summary>
          <div className="mt-3 max-h-72 space-y-3 overflow-y-auto text-sm">
            {draft.pages.slice(0, 8).map((p) => (
              <div key={p.n}>
                <p className="font-bold text-ink-soft">
                  {unit === "pages" ? t("Page") : t("Section")} {p.n}
                </p>
                <p className="whitespace-pre-wrap">{p.text.slice(0, 400) || t("(no text)")}{p.text.length > 400 ? "…" : ""}</p>
              </div>
            ))}
          </div>
        </details>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button tone="white" onClick={onBack} disabled={busy}>
          {t("Choose something else")}
        </Button>
        <Button onClick={onConfirm} disabled={busy || textPages === 0}>{t("Make my map in {0}", language)}</Button>
      </div>
    </div>
  );
}
