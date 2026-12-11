"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMaterial, useProgress } from "@/lib/hooks";
import { deleteMaterial, updateProfile, useStore } from "@/lib/store";
import { isDue } from "@/lib/mastery";
import { buildPath, LESSONS_PER_TOPIC, nodeHref, nodeXp, type PathNode, type Unit } from "@/lib/path";
import { countdownLabel, daysUntil } from "@/lib/plan";
import { dayKey } from "@/lib/gamification";
import { Loading } from "@/components/shell";
import { Mascot, type Mood } from "@/components/mascot";
import { SourceDrawer } from "@/components/source";
import { Button, CARD_BG, LinkButton, StatusChip, buttonClass, cx, kindLabel } from "@/components/ui";
import { IconArrowLeft, IconBook, IconCalendar, IconChat, IconCheck, IconChest, IconFile, IconHeadphones, IconLock, IconStar, IconTarget, IconTrash, IconTrophy } from "@/components/icons";

/** Horizontal offsets that make the path wind left and right. */
const WAVE = [0, 52, 80, 52, 0, -52, -80, -52];

const UNIT_TONE = ["bg-leaf", "bg-sky", "bg-grape", "bg-bubblegum", "bg-orange", "bg-sun"];
const UNIT_SHADOW = ["var(--color-leaf-deep)", "var(--color-sky-deep)", "var(--color-grape-deep)", "#d24f8f", "var(--color-orange-deep)", "var(--color-sun-deep)"];

export function MaterialView() {
  const params = useSearchParams();
  const id = params.get("id");
  const isNew = params.get("new") === "1";
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const material = useMaterial(id);
  const progress = useProgress(material);
  const sessions = useStore((s) => s.sessions);
  const exams = useStore((s) => s.profile.exams);
  const lastMaterialId = useStore((s) => s.profile.lastMaterialId);
  const [open, setOpen] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sourcePage, setSourcePage] = useState<number | null>(null);
  const [today] = useState(() => dayKey(Date.now()));

  const path = useMemo(() => (material ? buildPath(material, progress, sessions) : null), [material, progress, sessions]);

  useEffect(() => {
    if (material && lastMaterialId !== material.id) updateProfile({ lastMaterialId: material.id });
  }, [material, lastMaterialId]);

  // Bring the current node into view once.
  const currentRef = useRef<HTMLDivElement | null>(null);
  const scrolled = useRef(false);
  useEffect(() => {
    if (!scrolled.current && currentRef.current) {
      scrolled.current = true;
      const r = currentRef.current.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.7) currentRef.current.scrollIntoView({ block: "center" });
    }
  });

  if (!ready) return <Loading label="Opening your material" />;
  if (!material || !path)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
        <Mascot mood="hmm" size={110} />
        <h1 className="font-display text-2xl font-bold">We can’t find that material</h1>
        <p className="text-ink-soft">It may have been deleted from your account.</p>
        <LinkButton href="/home">Back home</LinkButton>
      </div>
    );

  const weak = progress.filter((p) => p.status === "weak");
  const due = progress.filter((p) => isDue(p));
  const strong = progress.filter((p) => p.status === "strong").length;
  const exam = exams.filter((e) => e.materialId === material.id && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const unitLabel = material.kind === "pdf" || material.kind === "sample" ? "p." : "§";
  let waveIndex = 0;

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:py-6">
      <div className="min-w-0">
        <Link href="/home" className="mb-3 inline-flex items-center gap-1 font-bold text-ink-soft hover:text-ink">
          <IconArrowLeft size={18} /> Home
        </Link>

        {isNew && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-leaf-soft p-3 font-semibold animate-pop">
            <Mascot mood="cheer" size={44} />
            We found {material.topics.length} topics and built your path. Tap the first lesson to start!
          </div>
        )}

        <div className="mb-4 grid grid-cols-3 gap-2 lg:hidden">
          <QuickAction href={`/ask?id=${material.id}`} icon={<IconChat size={20} />} label="Ask" tone="bg-sky-soft text-sky-deep" />
          <QuickAction
            href={weak.length ? `/practice?id=${material.id}&mode=weak` : undefined}
            icon={<IconTarget size={20} />}
            label={weak.length ? `Weak (${weak.length})` : "No weak"}
            tone="bg-cherry-soft text-cherry-deep"
          />
          <QuickAction
            href={due.length ? `/practice?id=${material.id}&mode=due` : undefined}
            icon={<IconCalendar size={20} />}
            label={due.length ? `Review (${due.length})` : "No review"}
            tone="bg-grape-soft text-grape-deep"
          />
        </div>

        {path.units.map((unit, ui) => (
          <section key={unit.number} aria-labelledby={`unit-${unit.number}`} className="mb-6">
            <UnitBanner unit={unit} index={ui} count={path.units.length} />
            <ol className="relative mx-auto flex max-w-[22rem] flex-col items-center gap-6 pb-2 pt-12">
              {unit.nodes.map((node, ni) => {
                const offset = WAVE[waveIndex++ % WAVE.length];
                const isCurrent = node.state === "current";
                const mascotHere = ni === 1 && unit.nodes.length > 2;
                return (
                  <li key={node.key} className="relative flex w-full justify-center" style={{ zIndex: open === node.key ? 20 : 1 }}>
                    <div style={{ transform: `translateX(${offset}px)` }} ref={isCurrent ? currentRef : undefined}>
                      <PathButton node={node} unitIndex={ui} open={open === node.key} onToggle={() => setOpen(open === node.key ? null : node.key)} />
                    </div>
                    {mascotHere && (
                      <div
                        className="pointer-events-none absolute top-1/2 hidden -translate-y-1/2 min-[400px]:block"
                        style={offset >= 0 ? { left: "0.25rem" } : { right: "0.25rem" }}
                        aria-hidden="true"
                      >
                        <Mascot mood={moodFor(unit)} size={96} />
                      </div>
                    )}
                    {open === node.key && (
                      <NodePopover
                        node={node}
                        materialId={material.id}
                        unitIndex={ui}
                        onClose={() => setOpen(null)}
                        onSource={(p) => setSourcePage(p)}
                        unitLabel={unitLabel}
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>

      <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start" aria-label="About this material">
        <div className={cx("relative overflow-hidden rounded-2xl p-4 pb-5", CARD_BG[material.color])}>
          <Image src="/mascot/feature-path.webp" alt="" width={120} height={120} className="pointer-events-none absolute -right-2 -top-2 h-20 w-auto" />
          <p className="text-xs font-bold uppercase tracking-wider text-ink/70">
            {material.subject ?? kindLabel(material.kind)} · {material.pages.length} {material.kind === "pdf" || material.kind === "sample" ? "pages" : "sections"}
          </p>
          <h1 className="relative mt-1 pr-16 font-display text-2xl font-bold leading-tight text-ink">{material.title}</h1>
          <div className="mt-3 flex items-center gap-2">
            <span className="h-3 flex-1 overflow-hidden rounded-full bg-white/50">
              <span className="block h-full rounded-full bg-white" style={{ width: `${(path.completed / Math.max(1, path.total)) * 100}%` }} />
            </span>
            <span className="text-sm font-bold text-ink">
              {path.completed}/{path.total}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold text-ink/80">
            {strong} strong · {weak.length} weak · {material.topics.length} topics
          </p>
          {exam && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-xs font-bold">
              <IconCalendar size={14} /> {exam.title}: {countdownLabel(daysUntil(exam.date, today))}
            </p>
          )}
        </div>

        <div className="hidden grid-cols-1 gap-2 lg:grid">
          <LinkButton href={`/ask?id=${material.id}`} tone="sky" className="w-full">
            <IconChat size={20} /> Ask about this material
          </LinkButton>
          {weak.length > 0 && (
            <LinkButton href={`/practice?id=${material.id}&mode=weak`} tone="cherry" className="w-full">
              <IconTarget size={20} /> Practise weak topics ({weak.length})
            </LinkButton>
          )}
          {due.length > 0 && (
            <LinkButton href={`/practice?id=${material.id}&mode=due`} tone="grape" className="w-full">
              <IconCalendar size={20} /> Review due ({due.length})
            </LinkButton>
          )}
        </div>

        <section className="rounded-3xl border-2 border-line bg-white p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-display text-base font-bold">
            <IconBook size={18} /> Topic guide
          </h2>
          <ol className="flex flex-col divide-y-2 divide-line">
            {material.topics.map((t, i) => {
              const p = progress.find((x) => x.topicId === t.id)!;
              return (
                <li key={t.id} className="py-2.5">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 font-display text-sm font-bold text-ink-faint">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug">{t.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <StatusChip status={p.status} />
                        <button
                          onClick={() => setSourcePage(t.pageStart)}
                          className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-bold text-sky-deep hover:bg-sky-soft"
                        >
                          <IconFile size={13} /> {unitLabel} {t.pageStart}
                          {t.pageEnd !== t.pageStart ? `–${t.pageEnd}` : ""}
                        </button>
                        {p.score !== null && <span className="text-xs font-bold text-ink-soft">{p.score}/100</span>}
                        <Link
                          href={`/listen?id=${material.id}&topic=${t.id}`}
                          className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-bold text-grape-deep hover:bg-grape-soft"
                        >
                          <IconHeadphones size={13} /> Listen
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="rounded-3xl border-2 border-dashed border-line p-4">
          {confirmDelete ? (
            <>
              <p className="text-sm font-semibold">Delete this material and all its answers? This can’t be undone.</p>
              <div className="mt-2 flex gap-2">
                <Button
                  tone="cherry"
                  size="sm"
                  onClick={async () => {
                    await deleteMaterial(material.id);
                    router.push("/home");
                  }}
                >
                  Delete
                </Button>
                <Button tone="white" size="sm" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </Button>
              </div>
            </>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-cherry-deep">
              <IconTrash size={16} /> Delete material
            </button>
          )}
        </div>
      </aside>

      {sourcePage !== null && <SourceDrawer material={material} page={sourcePage} onClose={() => setSourcePage(null)} />}
    </div>
  );
}

function moodFor(unit: Unit): Mood {
  const nodes = unit.nodes;
  if (nodes.every((n) => n.state === "done")) return "cheer";
  if (nodes.some((n) => n.type === "topic" && n.progress.status === "weak")) return "hmm";
  if (nodes.every((n) => n.state === "locked")) return "sleep";
  return "happy";
}

function QuickAction({ href, icon, label, tone }: { href?: string; icon: React.ReactNode; label: string; tone: string }) {
  const cls = cx("flex h-12 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold", tone, !href && "opacity-50");
  return href ? (
    <Link href={href} className={cls}>
      {icon}
      {label}
    </Link>
  ) : (
    <span className={cls}>
      {icon}
      {label}
    </span>
  );
}

function UnitBanner({ unit, index, count }: { unit: Unit; index: number; count: number }) {
  return (
    <div
      className={cx("sticky top-[3.6rem] z-10 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 lg:top-3", UNIT_TONE[index % UNIT_TONE.length])}
      style={{ boxShadow: `0 4px 0 ${UNIT_SHADOW[index % UNIT_SHADOW.length]}` }}
    >
      <div className="min-w-0">
        <p className="font-display text-xs font-bold uppercase tracking-widest text-ink/70">
          Unit {unit.number} of {count}
        </p>
        <h2 id={`unit-${unit.number}`} className="line-clamp-2 font-display text-lg font-bold leading-tight text-ink sm:text-xl">
          {unit.description}
        </h2>
      </div>
      <span className="shrink-0 rounded-xl bg-white/35 px-3 py-1.5 text-xs font-bold text-ink">
        {unit.nodes.filter((n) => n.state === "done").length}/{unit.nodes.length}
      </span>
    </div>
  );
}

function PathButton({ node, unitIndex, open, onToggle }: { node: PathNode; unitIndex: number; open: boolean; onToggle: () => void }) {
  const locked = node.state === "locked";
  const done = node.state === "done";
  const current = node.state === "current";
  const tone = locked ? "bg-[#e5e1da]" : done ? "bg-sun" : UNIT_TONE[unitIndex % UNIT_TONE.length];
  const shadow = locked ? "#c9c3b8" : done ? "var(--color-sun-deep)" : UNIT_SHADOW[unitIndex % UNIT_SHADOW.length];
  const big = node.type !== "topic";
  const ringPct = node.type === "topic" ? node.lessonsDone / LESSONS_PER_TOPIC : 0;
  const label =
    node.type === "topic"
      ? `${node.topic.title}, ${locked ? "locked" : done ? "complete" : `lesson ${Math.min(node.lessonsDone + 1, LESSONS_PER_TOPIC)} of ${LESSONS_PER_TOPIC}`}`
      : node.type === "review"
        ? `Unit ${node.unit} review, ${locked ? "locked" : done ? "complete" : "ready"}`
        : `Final check, ${locked ? "locked" : done ? "complete" : "ready"}`;

  const icon = locked ? (
    <IconLock size={30} />
  ) : node.type === "review" ? (
    <IconChest size={34} />
  ) : node.type === "final" ? (
    <IconTrophy size={34} />
  ) : done ? (
    <IconCheck size={34} />
  ) : (
    <IconStar size={34} />
  );

  return (
    <div className="relative flex flex-col items-center">
      {current && !open && (
        <span className="absolute -top-12 z-10 animate-bob whitespace-nowrap rounded-xl border-2 border-line bg-white px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wider text-orange-deep shadow-[var(--shadow-soft)]">
          {node.type === "topic" && node.lessonsDone > 0 ? "Continue" : "Start"}
          <span className="absolute -bottom-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-line bg-white" />
        </span>
      )}
      <span className="relative flex items-center justify-center">
        {current && (
          <svg className="absolute" width={big ? 112 : 100} height={big ? 112 : 100} viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" fill="none" stroke="#e5e1da" strokeWidth="7" />
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              stroke="var(--color-leaf)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0.001, ringPct) * 289} 289`}
              transform="rotate(-90 50 50)"
            />
          </svg>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={label}
          className={cx(
            "relative flex items-center justify-center rounded-full transition active:translate-y-[5px]",
            big ? "h-[5.25rem] w-[5.25rem]" : "h-[4.6rem] w-[4.6rem]",
            tone,
            locked ? "text-[#a39d93]" : "text-ink",
          )}
          style={{ boxShadow: `0 7px 0 ${shadow}` }}
        >
          <span className="absolute left-3 top-2 h-3 w-5 rounded-full bg-white/35" aria-hidden="true" />
          {icon}
        </button>
      </span>
    </div>
  );
}

function NodePopover({
  node,
  materialId,
  unitIndex,
  onClose,
  onSource,
  unitLabel,
}: {
  node: PathNode;
  materialId: string;
  unitIndex: number;
  onClose: () => void;
  onSource: (page: number) => void;
  unitLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest("[aria-expanded]")) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [onClose]);

  const locked = node.state === "locked";
  const done = node.state === "done";
  const tone = locked ? "bg-white border-2 border-line text-ink" : done ? "bg-sun text-ink" : cx(UNIT_TONE[unitIndex % UNIT_TONE.length], "text-ink");
  const title = node.type === "topic" ? node.topic.title : node.type === "review" ? `Unit ${node.unit} review` : "Final check";
  const sub =
    node.type === "topic"
      ? done
        ? "Complete! Practise again to keep it strong."
        : `Lesson ${Math.min(node.lessonsDone + 1, LESSONS_PER_TOPIC)} of ${LESSONS_PER_TOPIC} · 4 questions`
      : node.type === "review"
        ? "Mixed questions from every topic in this unit"
        : "Questions from every topic in this material";

  return (
    <div ref={ref} role="dialog" aria-label={title} className="absolute left-1/2 top-full z-30 mt-4 w-[min(19rem,calc(100vw-2rem))] -translate-x-1/2 animate-pop">
      <div className={cx("relative rounded-2xl p-4 shadow-[var(--shadow-lift)]", tone)}>
        <span className={cx("absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45", locked ? "border-l-2 border-t-2 border-line bg-white" : tone)} />
        <p className="relative font-display text-lg font-bold leading-snug">{title}</p>
        <p className={cx("relative mt-0.5 text-sm font-semibold", locked ? "text-ink-soft" : "text-ink/75")}>
          {locked ? (node.type === "topic" ? "Start the topic before this one to unlock it." : "Start every topic above to unlock this.") : sub}
        </p>
        {node.type === "topic" && (
          <p className="relative mt-2 flex flex-wrap items-center gap-1.5">
            <StatusChip status={node.progress.status} className="bg-white/80" />
            <button
              onClick={() => onSource(node.topic.pageStart)}
              className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-xs font-bold text-ink hover:bg-white"
            >
              <IconFile size={13} /> Read {unitLabel} {node.topic.pageStart}
              {node.topic.pageEnd !== node.topic.pageStart ? `–${node.topic.pageEnd}` : ""}
            </button>
          </p>
        )}
        {locked ? (
          <span className={buttonClass("white", "md", "pointer-events-none relative mt-3 w-full opacity-60")}>Locked</span>
        ) : (
          <div className="relative mt-3 flex gap-2">
            <Link href={nodeHref(materialId, node)} className={buttonClass("white", "md", "flex-1")}>
              {done ? "Practise again" : node.type === "topic" && node.lessonsDone > 0 ? "Continue" : "Start"} +{nodeXp(node)} XP
            </Link>
            {node.type === "topic" && (
              <Link
                href={`/listen?id=${materialId}&topic=${node.topic.id}`}
                aria-label={`Listen to ${node.topic.title}`}
                title="Listen instead of reading"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-white text-grape-deep shadow-[0_4px_0_var(--color-line)] active:translate-y-[3px] active:shadow-none"
              >
                <IconHeadphones size={22} />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
