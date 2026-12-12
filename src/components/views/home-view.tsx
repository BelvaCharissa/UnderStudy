"use client";

import Image from "next/image";
import Link from "next/link";
import type { Badge } from "@/lib/gamification";
import { useMemo, useState } from "react";
import { useAllProgress, useDue, useStats } from "@/lib/hooks";
import { saveMaterials, useStore } from "@/lib/store";
import { api } from "@/lib/api";
import { articleUrl, COLORS, createMaterial } from "@/lib/library";
import { STARTERS, starterMaterial, SUGGESTED } from "@/lib/sample";
import { buildPath, nodeHref } from "@/lib/path";
import { countdownLabel, daysUntil, sortedExams } from "@/lib/plan";
import { greeting } from "@/lib/gamification";
import { IconArrowRight, IconCalendar, IconCheck, IconHeadphones, IconPlus, IconTarget } from "../icons";
import { Mascot } from "../mascot";
import { Art, type ArtName } from "../art";
import { Book, BookButton } from "../book";
import { buttonClass, cx, SectionTitle, StatusChip } from "../ui";
import { useT, type Translate } from "@/lib/i18n";

/** The shelf shows seven books; suggestions fill the places the learner has not used yet. */
const SHELF = 7;

export function HomeView() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const all = useAllProgress();
  const due = useDue();
  const stats = useStats();
  const language = useStore((s) => s.settings.language);
  const [now] = useState(() => new Date());
  const [adding, setAdding] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  const paths = useMemo(
    () => all.map(({ material, progress }) => ({ material, progress, path: buildPath(material, progress, sessions) })),
    [all, sessions],
  );
  const focus = paths.find((p) => p.material.id === profile.lastMaterialId) ?? paths[0];
  const exams = sortedExams(profile.exams, stats.today);
  const nextExam = exams[0];
  const weak = all.flatMap(({ material, progress }) =>
    progress.filter((p) => p.status === "weak").map((p) => ({ material, p, topic: material.topics.find((t) => t.id === p.topicId)! })),
  );
  const goalLeft = Math.max(0, stats.goalXp - stats.todayXp);

  // Books that are not on the learner's own shelf yet. One tap adds them.
  const room = Math.max(0, SHELF - all.length);
  const ready = STARTERS.filter((b) => !all.some((a) => a.material.id === b.id)).slice(0, room);
  const suggested = SUGGESTED.filter((t) => !all.some((a) => (a.material.originalTitle ?? a.material.title) === t.title)).slice(0, room - ready.length);

  async function addSuggested(book: (typeof SUGGESTED)[number]) {
    setAdding(book.title);
    setAddError(null);
    try {
      const url = articleUrl(book.title, "en");
      const page = await api.fetchUrl({ url });
      await createMaterial({ title: book.title, kind: "web", pages: page.pages, language, count: COLORS.indexOf(book.color), source: url, subject: book.subject });
    } catch (e) {
      setAddError(t((e as Error).message));
    } finally {
      setAdding(null);
    }
  }

  const summary = (() => {
    if (!stats.activeToday && stats.streakDays > 0) return t("Keep your {0}-day streak going — one lesson is enough today.", stats.streakDays);
    if (goalLeft === 0) return t("Daily goal done: {0} XP today. Great work!", stats.todayXp);
    if (stats.todayXp > 0) return t("{0} XP so far today, {1} more to hit your goal.", stats.todayXp, goalLeft);
    if (nextExam) return t("{0} is {1}. Let’s get ready.", nextExam.title, countdownLabel(daysUntil(nextExam.date, stats.today), t).toLowerCase());
    return t("Ready for a quick lesson? It takes about three minutes.");
  })();

  const attention = [
    ...due.map((d) => ({ material: d.material, topic: d.topic, p: d.progress, why: t("Review due") })),
    ...weak.filter((w) => !due.some((d) => d.progress.topicId === w.p.topicId && d.material.id === w.material.id)).map((w) => ({ ...w, why: t("Weak topic") })),
  ].slice(0, 5);

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-10 pt-5 sm:px-8 lg:pt-10">
      {/* greeting, straight on the sky */}
      <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
        <div className="min-w-0">
          <p className="t-foot text-ink-soft">{now.toLocaleDateString(t.locale, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="t-large mt-1 sm:text-[2.75rem]">{greeting(profile.name, t, now)}</h1>
          <p className="mt-2 max-w-md text-[1.0625rem] text-ink-soft">{summary}</p>
        </div>
        <Mascot cycle={stats.activeToday ? ["jump", "dance", "trophy"] : ["wave", "run", "juggle"]} size={220} priority className="max-sm:h-32! max-sm:w-32!" />
        {focus?.path.current && (
          <div data-tour="start" className="col-span-2 mt-4 flex w-fit max-w-full items-center gap-3 sm:mt-0 max-sm:w-full">
            <Link href={nodeHref(focus.material.id, focus.path.current, profile.readTopics)} className={buttonClass("brand", "lg", "min-w-0 max-sm:flex-1")}>
              <span className="min-w-0 truncate">{nodeTitle(focus.path.current, t)}</span> <IconArrowRight size={20} className="shrink-0" />
            </Link>
            {focus.path.current.type === "topic" && (
              <Link
                href={`/listen?id=${focus.material.id}&topic=${focus.path.current.topic.id}`}
                aria-label={t("Listen to {0}", focus.path.current.topic.title)}
                title={t("Listen instead of reading")}
                className={buttonClass("white", "lg", "w-14 shrink-0 px-0!")}
              >
                <IconHeadphones size={22} />
              </Link>
            )}
          </div>
        )}
      </section>

      {/* progress medallions */}
      <section aria-label={t("Your progress")} className="mt-8 flex justify-around gap-2 sm:justify-start sm:gap-12">
        <Medal value={stats.streakDays} label={t("day streak")} pct={stats.activeToday ? 100 : 0} color="var(--color-orange)" art="flame" />
        <Medal value={stats.todayXp} label={t("of {0} XP today", stats.goalXp)} pct={(stats.todayXp / stats.goalXp) * 100} color="var(--color-sun)" art="bolt" />
        <Medal value={stats.level} label={t("level · {0} XP left", stats.xpForNext - stats.xpIntoLevel)} pct={stats.progress * 100} color="var(--color-brand)" art="medal" />
      </section>

      {/* bookshelf */}
      <section data-tour="shelf" aria-labelledby="materials-h" className="mt-10">
        <SectionTitle id="materials-h">{t("Your bookshelf")}</SectionTitle>
        <ul className="shelf grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
          {paths.map(({ material, path }) => {
            const exam = exams.find((e) => e.materialId === material.id);
            return (
              <li key={material.id} className="shelf-slot">
                <Book
                  href={`/material?id=${material.id}`}
                  color={material.color}
                  subject={t(material.subject ?? "My notes")}
                  title={material.title}
                  progress={path.completed / Math.max(1, path.total)}
                  note={t("{0} of {1} topics", path.completed, path.total)}
                  tag={exam ? countdownLabel(daysUntil(exam.date, stats.today), t) : undefined}
                />
              </li>
            );
          })}
          <li className="shelf-slot">
            <Link
              href="/add"
              className="flex aspect-[3/4] w-32 flex-col items-center justify-center gap-2 rounded-l-md rounded-r-2xl border-[3px] border-dashed border-brand/50 bg-white/70 p-3 text-center font-bold text-brand-deep transition hover:-translate-y-2 hover:bg-white active:scale-95 sm:w-36"
            >
              <IconPlus size={30} />
              {t("Add your own notes")}
            </Link>
          </li>
          {ready.map((b) => (
            <li key={b.id} className="shelf-slot">
              <BookButton color={b.color} subject={t(b.subject)} title={t(b.title)} note={t("Tap to add")} onClick={() => saveMaterials([starterMaterial(b.id)!])} />
            </li>
          ))}
          {suggested.map((book) => (
            <li key={book.title} className="shelf-slot">
              <BookButton color={book.color} subject={t(book.subject)} title={t(book.title)} note={adding === book.title ? t("Adding…") : t("Tap to add")} disabled={adding !== null} onClick={() => addSuggested(book)} />
            </li>
          ))}
        </ul>
        {addError && (
          <p role="alert" className="mt-4 w-fit rounded-full bg-white px-4 py-2 font-bold text-cherry-deep">
            {addError}
          </p>
        )}
      </section>

      {/* today */}
      <section aria-labelledby="today-h" className="mt-12">
        <SectionTitle id="today-h">{t("Today")}</SectionTitle>
        <div className="card grid grid-cols-1 gap-x-10 gap-y-6 p-5 sm:p-7 md:grid-cols-2">
          <div>
            <h3 className="t-head mb-3 flex items-center gap-2">
              <IconTarget size={20} className="text-brand" />{" "}{t("Daily quests")}
            </h3>
            <ul className="flex flex-col gap-4">
              {stats.quests.map((q) => {
                const done = q.progress >= q.target;
                return (
                  <li key={q.id} className="flex items-center gap-3">
                    <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", done ? "bg-leaf-deep text-white" : "bg-sun-soft")}>
                      {done ? <IconCheck size={20} /> : <Art name="bolt" size={26} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 font-bold">
                        {t(q.title, q.target)}
                        <span className="t-foot text-ink-soft">
                          {q.progress}/{q.target}
                        </span>
                      </span>
                      <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-ink/8">
                        <span className={cx("block h-full rounded-full transition-all", done ? "bg-leaf" : "bg-sun")} style={{ width: `${(q.progress / q.target) * 100}%` }} />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="t-head mb-3 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <IconCalendar size={20} className="text-cherry-deep" />{" "}{t("Coming up")}
              </span>
              <Link href="/plan" className="t-foot text-brand hover:underline">
                {t("Open plan")}
              </Link>
            </h3>
            {exams.length === 0 && attention.length === 0 && (
              <p className="text-ink-soft">
                {t("Nothing yet. Add an exam to get a study plan and reminders.")}{" "}
                <Link href="/plan" className="font-bold text-brand hover:underline">
                  {t("Add an exam")}
                </Link>{" "}
              </p>
            )}
            <ul className="flex flex-col divide-y divide-line">
              {exams.slice(0, 3).map((e) => {
                const d = daysUntil(e.date, stats.today);
                return (
                  <li key={e.id}>
                    <Link href="/plan" className="flex items-center gap-3 py-2.5 transition active:scale-[0.98]">
                      <span className={cx("flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full leading-none text-white", d <= 7 ? "bg-cherry-deep" : "bg-sky-deep")}>
                        <span className="t-head leading-none!">{Math.max(0, d)}</span>
                        <span className="text-[0.625rem] font-bold">{d === 1 ? t("day") : t("days")}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{e.title}</span>
                        <span className="t-foot text-ink-soft">{countdownLabel(d, t)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
              {attention.map(({ material, topic, p, why }) => (
                <li key={material.id + topic.id}>
                  <Link href={`/practice?id=${material.id}&mode=lesson&topic=${topic.id}`} className="flex items-center gap-3 py-2.5 transition active:scale-[0.98]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{topic.title}</span>
                      <span className="t-foot block truncate text-ink-soft">
                        {why} · {material.title}
                      </span>
                    </span>
                    <StatusChip status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* badges */}
      <section aria-labelledby="badges-h" className="mt-10">
        <SectionTitle id="badges-h">
          {t("Badges")}
          <span className="ml-2 text-base text-brand">{t("{0} of {1}", stats.badges.filter((b) => b.unlocked).length, stats.badges.length)}</span>
        </SectionTitle>
        <BadgeStrip badges={stats.badges} />
      </section>
    </div>
  );
}

/** One slim row of medals. Tapping one shows how to earn it; the closest goal is open at first. */
function BadgeStrip({ badges }: { badges: Badge[] }) {
  const t = useT();
  const next = [...badges].filter((b) => !b.unlocked).sort((a, b) => b.progress / b.target - a.progress / a.target)[0];
  const [picked, setPicked] = useState<string | null>(null);
  const open = badges.find((b) => b.id === picked) ?? next ?? badges[0];
  return (
    <div className="rounded-3xl bg-white/90 p-3 shadow-[var(--shadow-soft)]">
      <ul className="flex gap-1 overflow-x-auto scrollbar-none sm:justify-between">
        {badges.map((b) => (
          <li key={b.id} className="shrink-0">
            <button
              type="button"
              onClick={() => setPicked(b.id)}
              aria-pressed={b.id === open.id}
              aria-label={`${t(b.title)}, ${b.unlocked ? t("Earned") : t("{0} of {1}", b.progress, b.target)}`}
              className={cx("flex h-16 w-16 items-center justify-center rounded-2xl transition active:scale-90", b.id === open.id ? "bg-brand-soft" : "hover:bg-ink/5")}
            >
              <Image src={`/badges/${b.id}.webp`} alt="" width={48} height={48} quality={90} draggable={false} className={cx("h-12 w-12 object-contain", !b.unlocked && "opacity-45 grayscale")} />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 px-2 pb-1" aria-live="polite">
        <b>{t(open.title)}</b>
        <span className="text-sm text-ink-soft">{t(open.description)}</span>
        <span className={cx("ml-auto text-sm font-bold", open.unlocked ? "text-leaf-deep" : "text-brand")}>{open.unlocked ? t("Earned") : t("{0} of {1}", open.progress, open.target)}</span>
      </p>
    </div>
  );
}

function Medal({ value, label, pct, color, art }: { value: number; label: string; pct: number; color: string; art: ArtName }) {
  const c = 2 * Math.PI * 44;
  return (
    <div className="flex w-24 flex-col items-center gap-2 text-center sm:w-28">
      <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white shadow-[var(--shadow-soft)] sm:h-24 sm:w-24">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-line)" strokeWidth="8" />
          <circle cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * Math.min(100, pct)) / 100} style={{ transition: "stroke-dashoffset 0.8s ease-out" }} opacity={pct > 0 ? 1 : 0} />
        </svg>
        <span className="t-title">{value}</span>
        <Art name={art} size={44} className="absolute -right-3 -top-1 h-9 w-9 sm:h-10 sm:w-10" />
      </span>
      <span className="t-foot leading-tight">{label}</span>
    </div>
  );
}

function nodeTitle(n: NonNullable<ReturnType<typeof buildPath>["current"]>, t: Translate) {
  if (n.type === "topic") return `${n.lessonsDone > 0 ? t("Continue") : t("Start")}: ${n.topic.title}`;
  if (n.type === "review") return t("Unit {0} review", n.unit);
  return t("Final check");
}
