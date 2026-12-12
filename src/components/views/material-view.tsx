"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMaterial, useMaterials, useProgress } from "@/lib/hooks";
import { deleteMaterial, updateProfile, useStore } from "@/lib/store";
import { isDue } from "@/lib/mastery";
import { buildPath, LESSONS_PER_TOPIC, needsReading, nodeHref, nodeXp, type PathNode, type Unit } from "@/lib/path";
import { countdownLabel, daysUntil } from "@/lib/plan";
import { dayKey } from "@/lib/gamification";
import { Loading } from "@/components/shell";
import { Mascot } from "@/components/mascot";
import { Art } from "@/components/art";
import { SourceDrawer } from "@/components/source";
import { Button, CARD_BG, LinkButton, StatusChip, buttonClass, cx, kindLabel } from "@/components/ui";
import { IconArrowRight, IconBook, IconCalendar, IconChat, IconPhone, IconCheck, IconChest, IconEye, IconFile, IconHeadphones, IconLock, IconPlus, IconTarget, IconTrash, IconTrophy } from "@/components/icons";
import { useT } from "@/lib/i18n";

/** Horizontal offsets (in % of the map width) that make the climb wind left and right. */
const WAVE = [0, 17, 24, 13, -8, -20, -24, -12];

const TOPIC_DOT = { new: "bg-brand-soft text-brand-deep", weak: "bg-cherry-deep text-white", learning: "bg-sun text-ink", strong: "bg-leaf-deep text-white" };
const TOPIC_WORD = { new: "Not started", weak: "Needs work", learning: "Getting there", strong: "Strong" };

const UNIT_TONE = ["bg-[#58cf74]", "bg-sky", "bg-grape", "bg-bubblegum", "bg-orange", "bg-sun"];
const UNIT_SHADOW = ["var(--color-leaf-deep)", "var(--color-sky-deep)", "var(--color-grape-deep)", "#b83480", "var(--color-orange-deep)", "#b98700"];

/** A preview of the map with the first two levels finished. It changes nothing in the learner's progress. */
function examplePath(path: ReturnType<typeof buildPath>): ReturnType<typeof buildPath> {
  let i = 0;
  const units = path.units.map((u) => ({
    ...u,
    nodes: u.nodes.map((n): PathNode => {
      const at = i++;
      const state = at < 2 ? "done" : at === 2 ? "current" : "locked";
      return n.type === "topic" ? { ...n, state, lessonsDone: at < 2 ? LESSONS_PER_TOPIC : at === 2 ? 1 : 0 } : { ...n, state };
    }),
  }));
  return { ...path, units, completed: 2 };
}

/** One step of the climb: a world sign or a playable level. */
type Step = { kind: "sign"; unit: Unit; index: number } | { kind: "level"; node: PathNode; unitIndex: number; level: number };

export function MaterialView() {
  const t = useT();
  const params = useSearchParams();
  const id = params.get("id");
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const material = useMaterial(id);
  const progress = useProgress(material);
  const sessions = useStore((s) => s.sessions);
  const exams = useStore((s) => s.profile.exams);
  const lastMaterialId = useStore((s) => s.profile.lastMaterialId);
  const materials = useMaterials();
  const [open, setOpen] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sourcePage, setSourcePage] = useState<number | null>(null);
  const [today] = useState(() => dayKey(Date.now()));

  const readTopics = useStore((s) => s.profile.readTopics);
  const [example, setExample] = useState(false);

  const path = useMemo(() => {
    if (!material) return null;
    const real = buildPath(material, progress, sessions);
    return example ? examplePath(real) : real;
  }, [material, progress, sessions, example]);

  useEffect(() => {
    if (material && lastMaterialId !== material.id) updateProfile({ lastMaterialId: material.id });
  }, [material, lastMaterialId]);

  // The map scrolls inside its own frame, which starts at the bottom (column-reverse).
  // Only when the learner is already higher up do we move to their level, before the first paint.
  const mapRef = useRef<HTMLDivElement | null>(null);
  const currentRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const map = mapRef.current;
    const node = currentRef.current;
    if (!map || !node) return;
    const gap = node.getBoundingClientRect().top - map.getBoundingClientRect().top - map.clientHeight * 0.45;
    if (gap < 0) map.scrollTop += gap;
  }, [material?.id, ready]);

  if (!ready) return <Loading label={t("Opening your material")} />;
  if (!material || !path)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
        <Mascot mood="hmm" size={110} />
        <h1 className="font-display text-2xl font-bold">{t("We can’t find that material")}</h1>
        <p className="text-ink-soft">{t("It may have been deleted from your account.")}</p>
        <LinkButton href="/home">{t("Back home")}</LinkButton>
      </div>
    );

  const weak = progress.filter((p) => p.status === "weak");
  const due = progress.filter((p) => isDue(p));
  const exam = exams.filter((e) => e.materialId === material.id && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const unitLabel = material.kind === "pdf" || material.kind === "sample" ? t("p.") : "§";
  let level = 0;
  const steps: Step[] = path.units.flatMap((unit, index) => [
    { kind: "sign" as const, unit, index },
    ...unit.nodes.map((node) => ({ kind: "level" as const, node, unitIndex: index, level: ++level })),
  ]);
  const offsetAt = (i: number) => (steps[i].kind === "sign" ? 0 : WAVE[i % WAVE.length]);

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-3 py-3 sm:px-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:py-6">
      <div className="min-w-0">
        {/* the learner's books, always in reach */}
        <nav aria-label={t("Your books")} className="mb-3 flex gap-3 overflow-x-auto px-1 pb-2 pt-1 scrollbar-none">
          {[material, ...materials.filter((m) => m.id !== material.id)].map((m) => {
            const on = m.id === material.id;
            return (
              <Link
                key={m.id}
                href={`/material?id=${m.id}`}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "flex min-h-15 max-w-64 shrink-0 items-center gap-3 rounded-2xl py-2 pl-3 pr-5 transition active:scale-95",
                  on ? cx(CARD_BG[m.color], "text-ink shadow-[var(--shadow-lift)] ring-4 ring-white") : "bg-white text-ink-soft shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:text-ink",
                )}
              >
                <span className={cx("relative h-10 w-8 shrink-0 rounded-l-[3px] rounded-r-lg", on ? "bg-white/75" : CARD_BG[m.color])} aria-hidden="true">
                  <span className="absolute inset-y-0 left-0 w-1.5 rounded-l-[3px] bg-ink/20" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[1.0625rem] font-extrabold leading-tight">{m.title}</span>
                  <span className="block truncate text-xs font-bold opacity-80">{t("{0} topics", m.topics.length)}</span>
                </span>
              </Link>
            );
          })}
          <Link href="/add" className="flex min-h-15 shrink-0 items-center gap-2 rounded-2xl bg-white/60 px-5 font-bold text-brand transition hover:bg-white active:scale-95">
            <IconPlus size={20} />{" "}{t("Add")}
          </Link>
        </nav>

        {path.completed === 0 && sessions.every((x) => x.materialId !== material.id) && !example && (
          <button onClick={() => setExample(true)} className="mb-1 flex min-h-11 items-center gap-2 rounded-full bg-white/80 px-4 text-sm font-bold text-brand transition hover:bg-white active:scale-95">
            <IconEye size={18} />{" "}{t("See an example with 2 levels done")}
          </button>
        )}
        {example && (
          <p role="status" className="mb-1 flex flex-wrap items-center gap-x-3 rounded-2xl bg-sun px-4 py-2 font-bold">
            {t("Example only, your own progress hasn’t changed.")}
            <button onClick={() => setExample(false)} className="min-h-9 underline">
              {t("Back to my map")}
            </button>
          </p>
        )}

        {/* the climb: level 1 at the bottom, the final check at the top */}
        <div ref={mapRef} tabIndex={0} aria-label={t("Level map, level 1 is at the bottom")} className="flex h-[calc(100dvh-16rem)] min-h-[26rem] flex-col-reverse overflow-y-auto overflow-x-clip rounded-[2rem] shadow-[var(--shadow-lift)] scrollbar-none lg:h-[calc(100dvh-10.5rem)]">
          <div className="relative isolate aspect-[9/16] w-full shrink-0">
          <Image src="/scenes/climb.webp" alt="" fill sizes="(min-width: 1024px) 800px, 100vw" quality={90} priority className="-z-10 object-cover object-bottom" />
          <ol className="relative flex min-h-full flex-col-reverse pb-14 pt-[24%]">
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
                      <path d={`M ${50 + offset} 100 C ${50 + offset} 55, ${50 + nextOffset} 45, ${50 + nextOffset} 0`} fill="none" stroke="#fff6dc" strokeWidth="20" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity="0.9" />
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
                    <NodePopover node={step.node} level={step.level} above={i < 3}
                      example={example}
                      unread={needsReading(material.id, step.node, readTopics)}
                      href={nodeHref(material.id, step.node, readTopics)} materialId={material.id} unitIndex={step.unitIndex} onClose={() => setOpen(null)} onSource={(n) => setSourcePage(n)} unitLabel={unitLabel} />
                  )}
                </li>
              );
            })}
          </ol>
          </div>
        </div>
      </div>

      <aside className="flex min-w-0 flex-col gap-4 px-2 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-1.5rem)] lg:self-start lg:overflow-y-auto lg:rounded-3xl lg:px-0 scrollbar-none *:shrink-0" aria-label={t("About this material")}>
        <div className={cx("relative overflow-hidden rounded-3xl p-5 text-ink shadow-[var(--shadow-soft)]", CARD_BG[material.color])}>
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2.5 bg-ink/15" />
          <div className="flex items-center gap-4 pl-2">
            <div className="min-w-0 flex-1">
              <p className="t-foot">
                {t(material.subject ?? kindLabel(material.kind))}, {material.kind === "pdf" || material.kind === "sample" ? t("{0} pages", material.pages.length) : t("{0} sections", material.pages.length)}
              </p>
              <h1 className="mt-1 text-balance break-words font-display text-[1.375rem] leading-tight">{material.title}</h1>
            </div>
            <span className="relative flex h-18 w-18 shrink-0 items-center justify-center rounded-full bg-white">
              <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-line)" strokeWidth="9" />
                {path.completed > 0 && <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-brand)" strokeWidth="9" strokeLinecap="round" pathLength="1" strokeDasharray={`${path.completed / path.total} 1`} />}
              </svg>
              <b className="t-head">
                {path.completed}/{path.total}
              </b>
            </span>
          </div>
          {exam && (
            <p className="ml-2 mt-3 flex w-fit items-center gap-2 rounded-full bg-white/85 py-1 pl-2 pr-4 text-sm font-bold">
              <Art name="calendar" size={24} /> {exam.title}: {countdownLabel(daysUntil(exam.date, today), t)}
            </p>
          )}
          {material.source?.startsWith("http") && (
            <a href={material.source} target="_blank" rel="noreferrer" className="ml-2 mt-3 inline-block text-sm font-bold underline">
              {t("Open the original page")}
            </a>
          )}
        </div>
        <Link href={`/call?id=${material.id}`} className="call-sky flex items-center gap-2 rounded-3xl py-2 pl-2 pr-5 text-white shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 active:scale-[0.98]">
          <Mascot pose="wave" size={92} />
          <span className="min-w-0 flex-1">
            <b className="t-title block">{t("Let Studdy call you")}</b>
            <span className="text-sm">{t("A spoken exam. Just answer the phone and talk.")}</span>
          </span>
          <span className="flex h-11 w-11 shrink-0 animate-wiggle items-center justify-center rounded-full bg-leaf-deep">
            <IconPhone size={22} />
          </span>
        </Link>
        <Link href={`/teach?id=${material.id}`} className="group flex items-center gap-2 rounded-3xl bg-brand py-2 pl-2 pr-5 text-white shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 active:scale-[0.98]">
          <Mascot pose="juggle" size={92} />
          <span className="min-w-0 flex-1">
            <b className="t-title block">{t("Teach Studdy")}</b>
            <span className="text-sm">{t("Studdy explains and gets one thing wrong. Catch it.")}</span>
          </span>
        </Link>

        <div className="flex flex-col gap-3">
          <LinkButton href={`/ask?id=${material.id}`} tone="white" className="w-full">
            <IconChat size={20} />{" "}{t("Ask about this material")}
          </LinkButton>
          {weak.length > 0 && (
            <LinkButton href={`/practice?id=${material.id}&mode=weak`} tone="cherry" className="w-full">
              <IconTarget size={20} />{" "}{t("Practise weak topics ({0})", weak.length)}
            </LinkButton>
          )}
          {due.length > 0 && (
            <LinkButton href={`/practice?id=${material.id}&mode=due`} tone="grape" className="w-full">
              <IconCalendar size={20} />{" "}{t("Review due ({0})", due.length)}
            </LinkButton>
          )}
        </div>

        <details className="card group p-5" open>
          <summary className="t-head flex cursor-pointer list-none items-center gap-2">
            <IconBook size={20} className="text-brand" />{" "}{t("Topic guide")}
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-sm text-brand-deep">{t("{0}/{1} done", path.completed, path.total)}</span>
            <IconArrowRight size={18} className="ml-auto transition group-open:rotate-90" />
          </summary>
          <ol className="mt-3 flex flex-col">
            {material.topics.map((topic, i) => {
              const p = progress.find((x) => x.topicId === topic.id)!;
              const last = i === material.topics.length - 1;
              return (
                <li key={topic.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {!last && <span aria-hidden="true" className="absolute bottom-0 left-[1.05rem] top-9 w-0.5 bg-line" />}
                  <span className={cx("relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold", TOPIC_DOT[p.status])}>{p.status === "strong" ? <IconCheck size={18} /> : i + 1}</span>
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="font-bold leading-snug">{topic.title}</p>
                    <p className="text-sm text-ink-soft">{p.score !== null ? `${t(TOPIC_WORD[p.status])}, ${p.score}/100` : t(TOPIC_WORD[p.status])}</p>
                    <div className="mt-1.5 flex gap-2">
                      <button onClick={() => setSourcePage(topic.pageStart)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-sm font-bold text-brand-deep transition hover:bg-brand-soft active:scale-95">
                        <IconFile size={15} /> {unitLabel} {topic.pageStart}
                        {topic.pageEnd !== topic.pageStart ? `–${topic.pageEnd}` : ""}
                      </button>
                      <Link href={`/listen?id=${material.id}&topic=${topic.id}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-sm font-bold text-brand-deep transition hover:bg-brand-soft active:scale-95">
                        <IconHeadphones size={15} />{" "}{t("Listen")}
                      </Link>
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
              <p className="text-sm font-semibold">{t("Delete this material and all its answers? This can’t be undone.")}</p>
              <div className="mt-2 flex gap-2">
                <Button
                  tone="cherry"
                  size="sm"
                  onClick={async () => {
                    await deleteMaterial(material.id);
                    router.push("/home");
                  }}
                >
                  {t("Delete")}
                </Button>
                <Button tone="white" size="sm" onClick={() => setConfirmDelete(false)}>
                  {t("Keep it")}
                </Button>
              </div>
            </>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-cherry-deep">
              <IconTrash size={16} />{" "}{t("Delete material")}
            </button>
          )}
        </div>
      </aside>

      {sourcePage !== null && <SourceDrawer material={material} page={sourcePage} onClose={() => setSourcePage(null)} />}
    </div>
  );
}

function WorldSign({ unit, index }: { unit: Unit; index: number }) {
  const t = useT();
  return (
    <div className="relative max-w-[78%] text-center">
      <p className={cx("relative z-10 mx-auto -mb-2 w-fit rounded-full px-4 py-1 t-foot text-ink", UNIT_TONE[index % UNIT_TONE.length])}>{t("World {0}, {1}/{2} done", unit.number, unit.nodes.filter((n) => n.state === "done").length, unit.nodes.length)}</p>
      <h2 className="rounded-3xl bg-white px-5 pb-3 pt-4 t-head shadow-[var(--shadow-lift)]">{unit.title}</h2>
    </div>
  );
}

function PathButton({ node, level, unitIndex, open, onToggle }: { node: PathNode; level: number; unitIndex: number; open: boolean; onToggle: () => void }) {
  const t = useT();
  const locked = node.state === "locked";
  const done = node.state === "done";
  const current = node.state === "current";
  const tone = locked ? "bg-[#dcd9ee]" : done ? "bg-sun" : UNIT_TONE[unitIndex % UNIT_TONE.length];
  const shadow = locked ? "#aaa5cb" : done ? "#b98700" : UNIT_SHADOW[unitIndex % UNIT_SHADOW.length];
  const big = node.type !== "topic";
  const ringPct = node.type === "topic" ? node.lessonsDone / LESSONS_PER_TOPIC : 0;
  const label =
    node.type === "topic"
      ? `${node.topic.title}, ${locked ? t("Locked") : done ? t("Complete") : t("lesson {0} of {1}", Math.min(node.lessonsDone + 1, LESSONS_PER_TOPIC), LESSONS_PER_TOPIC)}`
      : node.type === "review"
        ? t("Unit {0} review, {1}", node.unit, locked ? t("Locked") : done ? t("Complete") : "ready")
        : t("Final check, {0}", locked ? t("Locked") : done ? t("Complete") : "ready");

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
  const name = node.type === "topic" ? node.topic.title : node.type === "review" ? t("World review") : t("Final check");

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
          aria-label={t("Level {0}: {1}", level, label)}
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
        {current && <b className="block t-head">{node.type === "topic" && node.lessonsDone > 0 ? t("Continue") : t("Start")}</b>}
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
  example,
  unread,
  href,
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
  example: boolean;
  /** The topic has not been read yet, so reading comes before practice. */
  unread: boolean;
  href: string;
  onClose: () => void;
  onSource: (page: number) => void;
  unitLabel: string;
}) {
  const t = useT();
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
  const title = node.type === "topic" ? node.topic.title : node.type === "review" ? t("Unit {0} review", node.unit) : t("Final check");
  const sub =
    node.type === "topic"
      ? done
        ? t("Complete! Practise again to keep it strong.")
        : t("Lesson {0} of {1} · 4 questions", Math.min(node.lessonsDone + 1, LESSONS_PER_TOPIC), LESSONS_PER_TOPIC)
      : node.type === "review"
        ? t("Mixed questions from every topic in this unit")
        : t("Questions from every topic in this material");

  return (
    <div ref={ref} role="dialog" aria-label={title} className={cx("absolute left-1/2 z-30 w-[min(20rem,calc(100vw-2.5rem))] -translate-x-1/2", above ? "bottom-full -mb-4" : "top-full -mt-2")}>
      <div className="relative animate-pop rounded-3xl bg-white p-5 shadow-[var(--shadow-lift)]">
        <p className={cx("mb-2 w-fit rounded-full px-3 py-0.5 t-foot text-ink", locked ? "bg-ink/10" : tone)}>{t("Level {0}", level)}</p>
        <p className="t-title">{title}</p>
        <p className={cx("relative mt-0.5 text-sm font-semibold", "text-ink-soft")}>
          {locked ? (node.type === "topic" ? t("Start the topic before this one to unlock it.") : t("Start every level below to unlock this.")) : sub}
        </p>
        {node.type === "topic" && (
          <p className="relative mt-2 flex flex-wrap items-center gap-1.5">
            <StatusChip status={node.progress.status} className="bg-paper" />
            <button
              onClick={() => onSource(node.topic.pageStart)}
              className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 text-xs font-bold text-ink hover:bg-white"
            >
              <IconFile size={13} />{" "}{t("Read")}{" "}{unitLabel} {node.topic.pageStart}
              {node.topic.pageEnd !== node.topic.pageStart ? `–${node.topic.pageEnd}` : ""}
            </button>
          </p>
        )}
        {locked ? (
          <span className={buttonClass("white", "md", "pointer-events-none relative mt-3 w-full opacity-60")}>{t("Locked")}</span>
        ) : example ? (
          <p className="mt-3 rounded-2xl bg-sun-soft px-4 py-2 text-sm font-bold">{t("This is only an example.")}</p>
        ) : (
          <div className="relative mt-3 flex gap-2">
            <Link href={href} className={buttonClass("brand", "md", "flex-1")}>
              {unread ? t("Read or listen first") : done ? t("Practise again") : node.type === "topic" && node.lessonsDone > 0 ? t("Continue") : t("Start")}
              {!unread && t(" +{0} XP", nodeXp(node))}
            </Link>
            {node.type === "topic" && !unread && (
              <Link
                href={`/listen?id=${materialId}&topic=${node.topic.id}`}
                aria-label={t("Listen to {0}", node.topic.title)}
                title={t("Listen instead of reading")}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand transition active:scale-90"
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
