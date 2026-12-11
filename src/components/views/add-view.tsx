"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { extractPdf, imageFileToJpeg, MAX_PDF_BYTES, MAX_PDF_PAGES, renderPages } from "@/lib/pdf";
import { saveMaterial, uid, useStore } from "@/lib/store";
import { textToSections } from "@/lib/text";
import type { CardColor, MaterialKind, Page } from "@/lib/types";
import { getLanguage } from "@/lib/languages";
import { Mascot } from "@/components/mascot";
import Image from "next/image";
import { Button, Card, Segmented, cx } from "@/components/ui";
import { IconAlert, IconCamera, IconCheckCircle, IconFile, IconGlobe, IconPaste, IconShield, IconUpload } from "@/components/icons";

type Source = "pdf" | "text" | "web" | "photo";
const COLORS: CardColor[] = ["orange", "sky", "leaf", "grape", "bubblegum", "sun"];

interface Draft {
  kind: MaterialKind;
  title: string;
  pages: Page[];
  scannedPages: number[];
  totalPages?: number;
  doc?: unknown;
}

export function AddView() {
  const router = useRouter();
  const language = useStore((s) => s.settings.language);
  const count = useStore((s) => s.materials.length);
  const [source, setSource] = useState<Source>("pdf");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run<T>(label: string, fn: () => Promise<T>) {
    setBusy(true);
    setError(null);
    setStatus(label);
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
      setStatus(null);
    }
  }

  async function makeTopics() {
    if (!draft) return;
    const pages = draft.pages.filter((p) => p.text.trim().length > 0);
    if (!pages.length) {
      setError("We couldn't find any text to study. Try another file, or read the scanned pages first.");
      return;
    }
    await run("Finding the topics in your material", async () => {
      const r = await api.topics({ pages, language, hint: draft.title });
      const id = uid("m_");
      await saveMaterial({
        id,
        title: draft.title.trim() || r.data.title,
        kind: draft.kind,
        pages,
        topics: r.data.topics.map((t, i) => ({ ...t, id: `t${i + 1}` })),
        createdAt: Date.now(),
        color: COLORS[count % COLORS.length],
      });
      router.push(`/material?id=${id}&new=1`);
    });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-5 flex items-center gap-4 overflow-hidden rounded-2xl bg-sky-soft px-5 py-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl leading-tight">Add your material</h1>
          <p className="mt-1 text-ink-soft">Notes, slides, a chapter or an article. Understudy only uses what you add here.</p>
        </div>
        <Image src="/mascot/feature-upload.webp" alt="" width={150} height={150} className="hidden h-28 w-auto shrink-0 sm:block" />
      </div>

      {!draft ? (
        <>
          <Segmented<Source>
            label="Material source"
            value={source}
            onChange={(v) => {
              setSource(v);
              setError(null);
            }}
            options={[
              { value: "pdf", label: "PDF", icon: <IconFile size={18} /> },
              { value: "text", label: "Text", icon: <IconPaste size={18} /> },
              { value: "web", label: "Web", icon: <IconGlobe size={18} /> },
              { value: "photo", label: "Photo", icon: <IconCamera size={18} /> },
            ]}
          />
          <div className="mt-5">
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
          <Mascot mood="think" size={64} className="animate-bob" />
          <div>
            <p className="font-display text-lg font-bold">{status}…</p>
            <p className="text-sm text-ink-soft">This usually takes a few seconds.</p>
          </div>
        </Card>
      )}
      {error && (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-2xl bg-cherry-soft p-4 font-semibold text-ink">
          <IconAlert className="mt-0.5 shrink-0 text-cherry-deep" />
          {error}
        </div>
      )}

      <p className="mt-8 flex items-start gap-2 text-sm text-ink-soft">
        <IconShield size={18} className="mt-0.5 shrink-0 text-leaf-deep" />
        PDFs are read in your browser. Text is sent to the AI only to make topics, questions and feedback, and is
        not stored on our server. You can delete any material at any time.
      </p>
    </div>
  );
}

type Runner = <T>(label: string, fn: () => Promise<T>) => Promise<T | undefined>;

function PdfInput({ busy, run, onDraft }: { busy: boolean; run: Runner; onDraft: (d: Draft) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  async function handle(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      await run("Checking", async () => {
        throw new Error("That isn't a PDF. Choose a .pdf file, or use Paste text or Photo.");
      });
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      await run("Checking", async () => {
        throw new Error("That PDF is larger than 20 MB. Try a smaller file or split it.");
      });
      return;
    }
    await run("Reading your PDF", async () => {
      const r = await extractPdf(file, (d, t) => setProgress(`Page ${d} of ${t}`));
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
          "flex w-full flex-col items-center gap-3 rounded-[var(--radius-card)] border-[3px] border-dashed px-6 py-12 text-center transition",
          drag ? "border-orange bg-orange-soft" : "border-line-strong bg-white hover:border-orange hover:bg-orange-soft/40",
        )}
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange text-ink">
          <IconUpload size={30} />
        </span>
        <span className="font-display text-xl font-bold">{progress ?? "Drop a PDF here or choose a file"}</span>
        <span className="text-sm text-ink-soft">Up to {MAX_PDF_PAGES} pages and 20 MB. Scanned pages can be read with AI.</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        aria-label="Choose a PDF file"
        onChange={(e) => {
          handle(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function TextInput({ onDraft }: { onDraft: (d: Draft) => void }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <Card className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-bold">Title</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="For example: Biology chapter 4, Photosynthesis"
          className="h-12 w-full rounded-2xl bg-cream px-4 outline-none ring-orange focus:ring-2"
        />
      </label>
      <label className="block">
        <span className="mb-1 block font-bold">Your notes or text</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          placeholder="Paste your notes, a chapter, or lecture transcript here."
          className="prose-read w-full rounded-2xl bg-cream p-4 leading-relaxed outline-none ring-orange focus:ring-2"
        />
      </label>
      <div className="flex items-center justify-between gap-3">
        <span className={cx("text-sm font-semibold", words && words < 80 ? "text-cherry-deep" : "text-ink-soft")}>
          {words} words{words > 0 && words < 80 ? " · add a bit more for good questions" : ""}
        </span>
        <Button
          disabled={words < 30}
          onClick={() => onDraft({ kind: "text", title: title || "My notes", pages: textToSections(text, 1000), scannedPages: [] })}
        >
          Continue
        </Button>
      </div>
    </Card>
  );
}

function WebInput({ busy, run, onDraft }: { busy: boolean; run: Runner; onDraft: (d: Draft) => void }) {
  const [url, setUrl] = useState("");
  return (
    <Card className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-bold">Web page address</span>
        <input
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://en.wikipedia.org/wiki/Photosynthesis"
          className="h-12 w-full rounded-2xl bg-cream px-4 outline-none ring-orange focus:ring-2"
        />
      </label>
      <p className="text-sm text-ink-soft">We keep only the article text. Pages behind a login can’t be read; paste their text instead.</p>
      <div className="flex justify-end">
        <Button
          disabled={busy || !/^https?:\/\/.+\..+/.test(url.trim())}
          onClick={() =>
            run("Reading the web page", async () => {
              const r = await api.fetchUrl({ url: url.trim() });
              onDraft({ kind: "web", title: r.title, pages: r.pages, scannedPages: [] });
            })
          }
        >
          Read page
        </Button>
      </div>
    </Card>
  );
}

function PhotoInput({ busy, run, onDraft }: { busy: boolean; run: Runner; onDraft: (d: Draft) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex w-full flex-col items-center gap-3 rounded-[var(--radius-card)] border-[3px] border-dashed border-line-strong bg-white px-6 py-12 text-center transition hover:border-sky hover:bg-sky-soft/40"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sky text-ink">
          <IconCamera size={30} />
        </span>
        <span className="font-display text-xl font-bold">Take or choose photos</span>
        <span className="text-sm text-ink-soft">Printed pages, a whiteboard or handwritten notes. Up to 10 photos.</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="sr-only"
        aria-label="Choose photos of your material"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []).slice(0, 10);
          e.target.value = "";
          if (!files.length) return;
          run(`Reading ${files.length} ${files.length === 1 ? "photo" : "photos"} with AI`, async () => {
            const images = await Promise.all(files.map(async (f) => ({ data: await imageFileToJpeg(f), mediaType: "image/jpeg" })));
            const r = await api.ocr({ images });
            const pages = r.data.map((text, i) => ({ n: i + 1, text }));
            onDraft({ kind: "photo", title: "Photographed notes", pages, scannedPages: [] });
          });
        }}
      />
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
  const textPages = draft.pages.filter((p) => p.text.trim().length > 0).length;
  const words = draft.pages.reduce((a, p) => a + (p.text.trim() ? p.text.trim().split(/\s+/).length : 0), 0);
  const unit = draft.kind === "pdf" || draft.kind === "photo" ? "pages" : "sections";
  const truncated = draft.totalPages && draft.totalPages > draft.pages.length;

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <label className="block">
          <span className="mb-1 block font-bold">Title</span>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="h-12 w-full rounded-2xl bg-cream px-4 font-semibold outline-none ring-orange focus:ring-2"
          />
        </label>
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft px-3 py-1 text-leaf-deep">
            <IconCheckCircle size={16} /> {textPages} {textPages === 1 ? unit.slice(0, -1) : unit} with text
          </span>
          <span className="rounded-full bg-ink/5 px-3 py-1 text-ink-soft">{words.toLocaleString()} words</span>
          {truncated && (
            <span className="rounded-full bg-sun-soft px-3 py-1">Only the first {draft.pages.length} of {draft.totalPages} pages are used</span>
          )}
        </div>

        {draft.scannedPages.length > 0 && (
          <div className="rounded-2xl bg-sky-soft p-4">
            <p className="font-bold">
              {draft.scannedPages.length} {draft.scannedPages.length === 1 ? "page looks" : "pages look"} scanned or image-only
              {draft.scannedPages.length <= 8 ? ` (page ${draft.scannedPages.join(", ")})` : ""}.
            </p>
            <p className="mt-1 text-sm text-ink-soft">AI can read the text in these pages, including handwriting. Up to 10 pages at a time.</p>
            <Button
              tone="sky"
              size="sm"
              className="mt-3"
              disabled={busy}
              onClick={() =>
                run("Reading scanned pages with AI", async () => {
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
              <IconCamera size={17} /> Read scanned pages
            </Button>
          </div>
        )}

        <details className="rounded-2xl bg-cream p-4">
          <summary className="cursor-pointer font-bold">Preview the text we found</summary>
          <div className="mt-3 max-h-72 space-y-3 overflow-y-auto text-sm">
            {draft.pages.slice(0, 8).map((p) => (
              <div key={p.n}>
                <p className="font-bold text-ink-soft">
                  {unit === "pages" ? "Page" : "Section"} {p.n}
                </p>
                <p className="whitespace-pre-wrap">{p.text.slice(0, 400) || "(no text)"}{p.text.length > 400 ? "…" : ""}</p>
              </div>
            ))}
          </div>
        </details>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button tone="white" onClick={onBack} disabled={busy}>
          Choose something else
        </Button>
        <Button onClick={onConfirm} disabled={busy || textPages === 0}>
          Make my topics in {language}
        </Button>
      </div>
    </div>
  );
}
