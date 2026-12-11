"use client";

import type { Page } from "./types";

export const MAX_PDF_PAGES = 50;
export const MAX_PDF_BYTES = 20 * 1024 * 1024;

type PdfJs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((m) => {
      m.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return m;
    });
  }
  return pdfjsPromise;
}

export interface PdfResult {
  pages: Page[];
  /** Page numbers with no text layer (likely scans). */
  scannedPages: number[];
  totalPages: number;
  title?: string;
}

/** Extract text per page in the browser. The file never leaves the device. */
export async function extractPdf(file: File, onProgress?: (done: number, total: number) => void): Promise<PdfResult & { doc: unknown }> {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const total = Math.min(doc.numPages, MAX_PDF_PAGES);
  const pages: Page[] = [];
  const scannedPages: number[] = [];
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      text += item.str;
      text += item.hasEOL ? "\n" : " ";
    }
    text = text.replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim();
    if (text.replace(/\s/g, "").length < 25) scannedPages.push(i);
    pages.push({ n: i, text });
    onProgress?.(i, total);
  }
  let title: string | undefined;
  try {
    const meta = await doc.getMetadata();
    const info = meta.info as { Title?: string } | undefined;
    title = info?.Title?.trim() || undefined;
  } catch {}
  return { pages, scannedPages, totalPages: doc.numPages, title, doc };
}

/** Render selected PDF pages to JPEG data for reading scanned pages with a vision model. */
export async function renderPages(doc: unknown, pageNumbers: number[]): Promise<{ n: number; data: string }[]> {
  const pdf = doc as Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>;
  const out: { n: number; data: string }[] = [];
  for (const n of pageNumbers.slice(0, 10)) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    out.push({ n, data: canvas.toDataURL("image/jpeg", 0.82).split(",")[1] });
  }
  return out;
}

/** Downscale a photo before sending it for transcription. */
export async function imageFileToJpeg(file: File, maxSide = 1800): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}
