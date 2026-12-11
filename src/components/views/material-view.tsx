"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMaterial, useProgress } from "@/lib/hooks";
import { deleteMaterial, useStore } from "@/lib/store";
import { isDue } from "@/lib/mastery";
import { Loading } from "@/components/shell";
import { Mascot } from "@/components/mascot";
import { SourceDrawer } from "@/components/source";
import { Button, CARD_BG, Card, LinkButton, ProgressBar, StatusChip, cx, kindLabel } from "@/components/ui";
import { IconArrowLeft, IconCalendar, IconChat, IconFile, IconSpark, IconTarget, IconTrash } from "@/components/icons";

export function MaterialView() {
  const params = useSearchParams();
  const id = params.get("id");
  const isNew = params.get("new") === "1";
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const material = useMaterial(id);
  const progress = useProgress(material);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sourcePage, setSourcePage] = useState<number | null>(null);

  if (!ready) return <Loading label="Opening your material" />;
  if (!material)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
        <Mascot mood="hmm" size={110} />
        <h1 className="font-display text-2xl font-bold">We can’t find that material</h1>
        <p className="text-ink-soft">It may have been deleted, or it was added in another browser.</p>
        <LinkButton href="/">Back to library</LinkButton>
      </div>
    );

  const weak = progress.filter((p) => p.status === "weak");
  const due = progress.filter((p) => isDue(p));
  const strong = progress.filter((p) => p.status === "strong").length;
  const unit = material.kind === "pdf" || material.kind === "sample" ? "p." : "§";

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-10">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 font-bold text-ink-soft hover:text-ink">
        <IconArrowLeft size={18} /> Library
      </Link>

      <div className={cx("relative overflow-hidden rounded-[2rem] p-6 sm:p-8", CARD_BG[material.color])}>
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/20" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="mb-2 inline-flex rounded-xl bg-white/90 px-2.5 py-1 text-sm font-bold">
              {kindLabel(material.kind)} · {material.pages.length} {material.kind === "pdf" || material.kind === "sample" ? (material.pages.length === 1 ? "page" : "pages") : material.pages.length === 1 ? "section" : "sections"} ·{" "}
              {material.topics.length} topics
            </p>
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{material.title}</h1>
            <p className="mt-2 font-semibold">
              {strong} of {material.topics.length} topics strong{weak.length ? ` · ${weak.length} weak` : ""}
            </p>
          </div>
          <Mascot mood={isNew ? "cheer" : weak.length ? "hmm" : "happy"} size={110} className="hidden shrink-0 sm:block" />
        </div>
      </div>

      {isNew && (
        <Card className="mt-5 flex items-center gap-3 bg-leaf-soft animate-pop">
          <IconSpark className="shrink-0 text-leaf-deep" />
          <p className="font-semibold">
            We found {material.topics.length} topics. Check they look right, then start practising.
          </p>
        </Card>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <LinkButton href={`/practice?id=${material.id}&mode=all`} size="lg" className="w-full">
          <IconSpark size={22} /> Practise
        </LinkButton>
        {weak.length ? (
          <LinkButton href={`/practice?id=${material.id}&mode=weak`} tone="cherry" size="lg" className="w-full">
            <IconTarget size={22} /> Practise my weak topics
          </LinkButton>
        ) : (
          <div className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-center text-sm font-bold text-ink-soft">
            <IconTarget size={20} /> No weak topics yet
          </div>
        )}
        <LinkButton href={`/ask?id=${material.id}`} tone="sky" size="lg" className="w-full">
          <IconChat size={22} /> Ask about it
        </LinkButton>
      </div>

      {due.length > 0 && (
        <Card className="mt-4 flex flex-wrap items-center gap-3 bg-grape-soft">
          <IconCalendar className="shrink-0 text-grape-deep" />
          <p className="flex-1 font-semibold">
            Time to review: {due.map((d) => material.topics.find((t) => t.id === d.topicId)?.title).join(", ")}
          </p>
          <LinkButton href={`/practice?id=${material.id}&mode=due`} tone="grape" size="sm">
            Review now
          </LinkButton>
        </Card>
      )}

      <h2 className="mb-3 mt-8 font-display text-2xl font-bold">Topics</h2>
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {material.topics.map((t, i) => {
          const p = progress.find((x) => x.topicId === t.id)!;
          return (
            <li key={t.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={cx(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-lg font-bold",
                      p.status === "weak" ? "bg-cherry-soft" : p.status === "strong" ? "bg-leaf-soft" : p.status === "learning" ? "bg-sky-soft" : "bg-cream",
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-lg font-bold leading-snug">{t.title}</h3>
                    <p className="mt-1 text-sm text-ink-soft">{t.summary}</p>
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  <StatusChip status={p.status} />
                  {p.score !== null && <span className="text-sm font-bold text-ink-soft">{p.score}/100 · {p.attempts} answered</span>}
                  <button
                    onClick={() => setSourcePage(t.pageStart)}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-bold text-sky-deep hover:bg-sky-soft"
                  >
                    <IconFile size={15} /> {unit} {t.pageStart}
                    {t.pageEnd !== t.pageStart ? `–${t.pageEnd}` : ""}
                  </button>
                </div>
                {p.score !== null && (
                  <ProgressBar
                    value={p.score}
                    tone={p.status === "weak" ? "bg-cherry" : p.status === "strong" ? "bg-leaf" : "bg-sky"}
                    label={`${t.title} mastery ${p.score} of 100`}
                  />
                )}
                <LinkButton href={`/practice?id=${material.id}&mode=topic&topic=${t.id}`} tone="white" size="sm" className="self-start">
                  Practise this topic
                </LinkButton>
              </Card>
            </li>
          );
        })}
      </ol>

      <div className="mt-10 flex flex-col items-start gap-3 rounded-[var(--radius-card)] bg-white/60 p-5">
        <p className="font-bold">Delete this material</p>
        <p className="text-sm text-ink-soft">Removes the material, its topics and all your answers from this browser. This can’t be undone.</p>
        {confirmDelete ? (
          <div className="flex flex-wrap gap-2">
            <Button
              tone="cherry"
              size="sm"
              onClick={async () => {
                await deleteMaterial(material.id);
                router.push("/");
              }}
            >
              <IconTrash size={17} /> Yes, delete it
            </Button>
            <Button tone="white" size="sm" onClick={() => setConfirmDelete(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button tone="white" size="sm" onClick={() => setConfirmDelete(true)}>
            <IconTrash size={17} /> Delete material
          </Button>
        )}
      </div>

      {sourcePage !== null && <SourceDrawer material={material} page={sourcePage} onClose={() => setSourcePage(null)} />}
    </div>
  );
}
