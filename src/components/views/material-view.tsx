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
import { Mascot } from "@/components/mascot";
import { SourceDrawer } from "@/components/source";
import { Button, CARD_BG, LinkButton, StatusChip, buttonClass, cx, kindLabel } from "@/components/ui";
import { IconArrowRight, IconBook, IconCalendar, IconChat, IconCheck, IconChest, IconFile, IconHeadphones, IconLock, IconPlus, IconTarget, IconTrash, IconTrophy } from "@/components/icons";

/** Horizontal offsets (in % of the map width) that make the climb wind left and right. */
const WAVE = [0, 17, 24, 13, -8, -20, -24, -12];

const UNIT_TONE = ["bg-[#58cf74]", "bg-sky", "bg-grape", "bg-bubblegum", "bg-orange", "bg-sun"];
const UNIT_SHADOW = ["var(--color-leaf-deep)", "var(--color-sky-deep)", "var(--color-grape-deep)", "#b83480", "var(--color-orange-deep)", "#b98700"];

/** One step of the climb: a world sign or a playable level. */
type Step = { kind: "sign"; unit: Unit; index: number } | { kind: "level"; node: PathNode; unitIndex: number; level: number };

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
  const materials = useStore((s) => s.materials);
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
      currentRef.current.scrollIntoView({ block: "center" });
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
  let level = 0;
  const steps: Step[] = path.units.flatMap((unit, index) => [
    { kind: "sign" as const, unit, index },
    ...unit.nodes.map((node) => ({ kind: "level" as const, node, unitIndex: index, level: ++level })),
  ]);
  const offsetAt = (i: number) => (steps[i].kind === "sign" ? 0 : WAVE[i % WAVE.length]);

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-3 py-3 sm:px-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:py-6">
      <div className="min-w-0">
        {/* book switcher and progress stay in reach while climbing */}
        <div className="sticky top-16 z-20 mb-3 lg:top-3">
          <nav aria-label="Your books" className="flex gap-2 overflow-x-auto rounded-full bg-white/90 p-1.5 shadow-[var(--shadow-soft)] backdrop-blur-xl scrollbar-none">
            {materials.map((m) => (
              <Link
                key={m.id}
                href={`/material?id=${m.id}`}
                aria-current={m.id === material.id ? "page" : undefined}
                className={cx("flex min-h-10 max-w-56 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-bold transition active:scale-95", m.id === material.id ? "bg-brand text-white" : "text-ink-soft hover:bg-ink/5")}
              >
                <span className={cx("h-4 w-3 shrink-0 rounded-l-[2px] rounded-r", CARD_BG[m.color])} aria-hidden="true" />
                <span className="truncate">{m.title}</span>
              </Link>
            ))}
            <Link href="/add" aria-label="Add another book" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand transition active:scale-90">
              <IconPlus size={20} />
            </Link>
          </nav>
        </div>

        {isNew && (
          <div className="mb-3 flex items-center gap-3 rounded-full bg-white/90 px-5 py-2 font-bold animate-pop">
            <Mascot pose="trophy" size={56} />
            {material.topics.length} topics found. Start climbing from the bottom!
          </div>
        )}

        {/* the climb: level 1 at the bottom, the castle at the top */}
        <div className="relative aspect-[9/16] rounded-[2rem] shadow-[var(--shadow-lift)]">
          <Image src="/scenes/climb.webp" alt="" fill sizes="(min-width: 1024px) 800px, 100vw" priority className="rounded-[2rem] object-cover object-bottom" />
          <ol className="relative flex min-h-full flex-col-reverse pb-24 pt-[24%]">
            {steps.map((step, i) => {
              const offset = offsetAt(i);
              const nextOffset = i + 1 < steps.length ? offsetAt(i + 1) : null;
              const key = step.kind === "sign" ? `sign-${step.unit.number}` : step.node.key;
              const isCurrent = step.kind === "level" && step.node.state === "current";
              const reached = step.kind === "level" && step.node.state !== "locked";
              return (
                <li key={key} className="relative flex min-h-50 flex-1 items-center justify-center" style={{ zIndex: open === key ? 20 : 1 }}>
                  {nextOffset !== null && (
                    <svg className="pointer-events-none absolute inset-x-0 bottom-1/2 -z-10 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <path d={`M ${50 + offset} 100 C ${50 + offset} 55, ${50 + nextOffset} 45, ${50 + nextOffset} 0`} fill="none" stroke="#fff6dc" strokeWidth="18" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity="0.9" />
                      <path d={`M ${50 + offset} 100 C ${50 + offset} 55, ${50 + nextOffset} 45, ${50 + nextOffset} 0`} fill="none" stroke={reached ? "var(--color-orange)" : "#d8c79a"} strokeWidth="5" strokeDasharray="2 13" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                  )}
                  {step.kind === "sign" ? (
                    <WorldSign unit={step.unit} index={step.index} />
                  ) : (
                    <div className="relative" style={{ left: `${offset}%` }} ref={isCurrent ? currentRef : undefined}>
                      <PathButton node={step.node} level={step.level} unitIndex={step.unitIndex} open={open === key} onToggle={() => setOpen(open === key ? null : key)} />
                      {isCurrent && (
                        <span className={cx("pointer-events-none absolute -top-6", offset > 0 ? "right-full" : "left-full")}>
                          <Mascot cycle={["run", "jump", "wave"]} size={124} className="max-sm:h-24! max-sm:w-24!" />
                        </span>
                      )}
                    </div>
                  )}
                  {step.kind === "level" && open === key && (
                    <NodePopover node={step.node} level={step.level} above={i < 3} materialId={material.id} unitIndex={step.unitIndex} onClose={() => setOpen(null)} onSource={(n) => setSourcePage(n)} unitLabel={unitLabel} />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <aside className="flex min-w-0 flex-col gap-4 px-2 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-1.5rem)] lg:self-start lg:overflow-y-auto lg:px-0 scrollbar-none" aria-label="About this material">
        <div className="card p-5">
          <p className="t-foot text-ink-soft">
            {material.subject ?? kindLabel(material.kind)}, {material.pages.length} {material.kind === "pdf" || material.kind === "sample" ? "pages" : "sections"}
          </p>
          <h1 className="t-title mt-1">{material.title}</h1>
          <div className="mt-3 flex items-center gap-3">
            <span className="h-3 flex-1 overflow-hidden rounded-full bg-ink/8">
              <span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${(path.completed / Math.max(1, path.total)) * 100}%` }} />
            </span>
            <span className="t-foot">
              {path.completed}/{path.total}
            </span>
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            {strong} strong, {weak.length} weak
            {exam && (
              <b className="text-cherry-deep">
                {" "}
                · {exam.title}: {countdownLabel(daysUntil(exam.date, today))}
              </b>
            )}
          </p>
          {material.source?.startsWith("http") && (
            <a href={material.source} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-bold text-brand hover:underline">
              Open the original page
            </a>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <LinkButton href={`/ask?id=${material.id}`} tone="brand" className="w-full">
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

        <details className="card group p-5" open>
          <summary className="t-head flex cursor-pointer list-none items-center gap-2">
            <IconBook size={20} className="text-brand" /> Topic guide
            <IconArrowRight size={18} className="ml-auto transition group-open:rotate-90" />
          </summary>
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
        </details>

        <div className="w-fit max-w-full rounded-2xl bg-white/85 px-4 py-3">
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

function WorldSign({ unit, index }: { unit: Unit; index: number }) {
  return (
    <div className="relative max-w-[78%] text-center">
      <p className={cx("relative z-10 mx-auto -mb-2 w-fit rounded-full px-4 py-1 t-foot text-ink", UNIT_TONE[index % UNIT_TONE.length])}>
        World {unit.number}, {unit.nodes.filter((n) => n.state === "done").length}/{unit.nodes.length} done
      </p>
      <h2 className="rounded-3xl bg-white px-5 pb-3 pt-4 t-head shadow-[var(--shadow-lift)]">{unit.title}</h2>
    </div>
  );
}

function PathButton({ node, level, unitIndex, open, onToggle }: { node: PathNode; level: number; unitIndex: number; open: boolean; onToggle: () => void }) {
  const locked = node.state === "locked";
  const done = node.state === "done";
  const current = node.state === "current";
  const tone = locked ? "bg-[#dcd9ee]" : done ? "bg-sun" : UNIT_TONE[unitIndex % UNIT_TONE.length];
  const shadow = locked ? "#aaa5cb" : done ? "#b98700" : UNIT_SHADOW[unitIndex % UNIT_SHADOW.length];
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
    <span className="font-display text-[2rem] leading-none">{level}</span>
  );
  const name = node.type === "topic" ? node.topic.title : node.type === "review" ? "World review" : "Final check";

  return (
    <div className="relative flex flex-col items-center">
      <span className="relative flex items-center justify-center">
        {current && (
          <svg className="absolute" width={big ? 118 : 106} height={big ? 118 : 106} viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" fill="none" stroke="#ffffff" strokeWidth="7" />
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
          aria-label={`Level ${level}: ${label}`}
          className={cx(
            "relative flex items-center justify-center rounded-full border-4 border-white transition hover:scale-105 active:translate-y-[6px] active:shadow-none!",
            big ? "h-22 w-22" : "h-19 w-19",
            tone,
            locked ? "text-[#5f5a85]" : "text-ink",
          )}
          style={{ boxShadow: `0 7px 0 ${shadow}` }}
        >
          <span className="absolute left-3 top-2 h-3 w-5 rounded-full bg-white/35" aria-hidden="true" />
          {icon}
        </button>
      </span>
      <span className={cx("absolute top-full w-max max-w-44 rounded-2xl px-3 py-1.5 text-center t-foot leading-tight", current ? "mt-4 bg-brand text-white shadow-[var(--shadow-lift)]" : locked ? "mt-2.5 bg-white/85 text-ink-soft" : "mt-2.5 bg-white text-ink")}>
        {current && <b className="block t-head">{node.type === "topic" && node.lessonsDone > 0 ? "Continue" : "Start"}</b>}
        <span className="line-clamp-2">{name}</span>
      </span>
    </div>
  );
}

function NodePopover({
  node,
  level,
  above,
  materialId,
  unitIndex,
  onClose,
  onSource,
  unitLabel,
}: {
  node: PathNode;
  level: number;
  /** Open upwards, for the lowest levels of the map. */
  above: boolean;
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
  const tone = done ? "bg-sun" : UNIT_TONE[unitIndex % UNIT_TONE.length];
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
    <div ref={ref} role="dialog" aria-label={title} className={cx("absolute left-1/2 z-30 w-[min(20rem,calc(100vw-2.5rem))] -translate-x-1/2", above ? "bottom-full -mb-4" : "top-full -mt-2")}>
      <div className="relative animate-pop rounded-3xl bg-white p-5 shadow-[var(--shadow-lift)]">
        <p className={cx("mb-2 w-fit rounded-full px-3 py-0.5 t-foot text-ink", locked ? "bg-ink/10" : tone)}>Level {level}</p>
        <p className="t-title">{title}</p>
        <p className={cx("relative mt-0.5 text-sm font-semibold", "text-ink-soft")}>
          {locked ? (node.type === "topic" ? "Start the topic before this one to unlock it." : "Start every level below to unlock this.") : sub}
        </p>
        {node.type === "topic" && (
          <p className="relative mt-2 flex flex-wrap items-center gap-1.5">
            <StatusChip status={node.progress.status} className="bg-paper" />
            <button
              onClick={() => onSource(node.topic.pageStart)}
              className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 text-xs font-bold text-ink hover:bg-white"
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
            <Link href={nodeHref(materialId, node)} className={buttonClass("brand", "md", "flex-1")}>
              {done ? "Practise again" : node.type === "topic" && node.lessonsDone > 0 ? "Continue" : "Start"} +{nodeXp(node)} XP
            </Link>
            {node.type === "topic" && (
              <Link
                href={`/listen?id=${materialId}&topic=${node.topic.id}`}
                aria-label={`Listen to ${node.topic.title}`}
                title="Listen instead of reading"
                className="flex h-12 w-12 shrink-0 items-center justify-center card text-grape-deep shadow-[var(--shadow-soft)] active:translate-y-[3px] active:shadow-none"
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
