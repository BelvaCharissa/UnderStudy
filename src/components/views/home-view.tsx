"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAllProgress, useDue, useStats } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { buildPath, nodeHref } from "@/lib/path";
import { countdownLabel, daysUntil, sortedExams } from "@/lib/plan";
import { greeting } from "@/lib/gamification";
import { IconArrowRight, IconBolt, IconCalendar, IconCheck, IconFlame, IconHeadphones, IconLock, IconPlus, IconStar, IconTarget, IconTrophy } from "../icons";
import { Mascot } from "../mascot";
import { buttonClass, CARD_BG, CARD_SOFT, cx, StatusChip } from "../ui";

export function HomeView() {
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const all = useAllProgress();
  const due = useDue();
  const stats = useStats();
  const [now] = useState(() => new Date());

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
  const first = profile.name.trim().split(/\s+/)[0];
  const goalLeft = Math.max(0, stats.goalXp - stats.todayXp);

  const summary = (() => {
    if (!stats.activeToday && stats.streakDays > 0) return `Keep your ${stats.streakDays}-day streak going — one lesson is enough today.`;
    if (goalLeft === 0) return `Daily goal done: ${stats.todayXp} XP today. Great work!`;
    if (stats.todayXp > 0) return `${stats.todayXp} XP so far today, ${goalLeft} more to hit your goal.`;
    if (nextExam) return `${nextExam.title} is ${countdownLabel(daysUntil(nextExam.date, stats.today)).toLowerCase()}. Let’s get ready.`;
    return "Ready for a quick lesson? It takes about three minutes.";
  })();

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:py-7">
      <div className="flex min-w-0 flex-col gap-5">
        {/* greeting */}
        <section className="relative overflow-hidden rounded-2xl bg-sky-deep p-5 text-white sm:p-6">
          <div className="relative z-10 max-w-[30rem] pr-24 sm:pr-0">
            <p className="font-display text-sm font-semibold uppercase tracking-widest text-white/75">
              {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold leading-tight sm:text-4xl">{greeting(profile.name, now)}</h1>
            <p className="mt-1.5 text-white/90">{summary}</p>
            {focus?.path.current && (
              <Link href={nodeHref(focus.material.id, focus.path.current)} className={buttonClass("sun", "md", "mt-4")}>
                {stats.activeToday ? "Continue" : "Start today’s lesson"} <IconArrowRight size={20} />
              </Link>
            )}
          </div>
          <Mascot mood={stats.activeToday ? "cheer" : "happy"} size={150} priority className="absolute -bottom-3 right-0 sm:right-6" />
        </section>

        {/* exam reminder */}
        {nextExam && daysUntil(nextExam.date, stats.today) <= 7 && (
          <Link
            href="/plan"
            className="flex items-center gap-3 rounded-2xl border-2 border-cherry/40 bg-cherry-soft px-4 py-3 font-semibold transition hover:border-cherry"
          >
            <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white font-display leading-none">
              <span className="text-lg font-bold text-cherry-deep">{Math.max(0, daysUntil(nextExam.date, stats.today))}</span>
              <span className="text-[0.6rem] font-bold uppercase text-ink-soft">days</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">
                {nextExam.title} · {countdownLabel(daysUntil(nextExam.date, stats.today))}
              </span>
              <span className="text-sm text-ink-soft">
                {first ? `${first}, here’s` : "Here’s"} your day-by-day plan so you’re ready in time.
              </span>
            </span>
            <IconArrowRight size={20} className="shrink-0 text-ink-soft" />
          </Link>
        )}

        {/* continue */}
        {focus && (
          <section aria-labelledby="continue-h">
            <div className="mb-2 flex items-end justify-between">
              <h2 id="continue-h" className="font-display text-xl font-bold">
                Continue learning
              </h2>
              <Link href={`/material?id=${focus.material.id}`} className="text-sm font-bold text-sky-deep hover:underline">
                Open path
              </Link>
            </div>
            <div className="relative">
            <Link
              href={`/material?id=${focus.material.id}`}
              className="flex items-center gap-4 rounded-2xl border-2 border-line bg-white p-4 pr-16 transition hover:border-line-strong"
            >
              <span className={cx("flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_-4px_0_rgb(0_0_0/0.12)]", CARD_BG[focus.material.color])}>
                <IconStar size={30} className="text-ink" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-lg font-bold">{focus.material.title}</span>
                <span className="block truncate text-sm text-ink-soft">
                  Next: {focus.path.current ? nodeTitle(focus.path.current) : "All done — try a final check"}
                </span>
                <span className="mt-2 flex items-center gap-2">
                  <span className="h-3 flex-1 overflow-hidden rounded-full bg-ink/10">
                    <span className="block h-full rounded-full bg-leaf" style={{ width: `${(focus.path.completed / Math.max(1, focus.path.total)) * 100}%` }} />
                  </span>
                  <span className="text-xs font-bold text-ink-soft">
                    {focus.path.completed}/{focus.path.total}
                  </span>
                </span>
              </span>
            </Link>
            {focus.path.current?.type === "topic" && (
              <Link
                href={`/listen?id=${focus.material.id}&topic=${focus.path.current.topic.id}`}
                aria-label={`Listen to ${focus.path.current.topic.title}`}
                title="Listen instead of reading"
                className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl border-2 border-line bg-white text-grape-deep shadow-[0_3px_0_var(--color-line)] hover:bg-grape-soft"
              >
                <IconHeadphones size={22} />
              </Link>
            )}
            </div>
          </section>
        )}

        {/* needs attention */}
        {(due.length > 0 || weak.length > 0) && (
          <section aria-labelledby="attention-h">
            <h2 id="attention-h" className="mb-2 font-display text-xl font-bold">
              Needs your attention
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[...due.map((d) => ({ ...d, p: d.progress, why: "Review due" })), ...weak.filter((w) => !due.some((d) => d.progress.topicId === w.p.topicId && d.material.id === w.material.id)).map((w) => ({ ...w, why: "Weak topic" }))]
                .slice(0, 6)
                .map(({ material, topic, p, why }) => (
                  <li key={material.id + topic.id}>
                    <Link
                      href={`/practice?id=${material.id}&mode=lesson&topic=${topic.id}`}
                      className="flex h-full items-center gap-3 rounded-2xl border-2 border-line bg-white p-3 transition hover:border-line-strong"
                    >
                      <span className={cx("h-10 w-1.5 shrink-0 rounded-full", why === "Review due" ? "bg-sky" : "bg-cherry")} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{topic.title}</span>
                        <span className="block truncate text-xs text-ink-soft">
                          {why} · {material.title}
                        </span>
                      </span>
                      <StatusChip status={p.status} />
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        )}

        {/* materials */}
        <section aria-labelledby="materials-h">
          <div className="mb-2 flex items-end justify-between">
            <h2 id="materials-h" className="font-display text-xl font-bold">
              Your materials
            </h2>
            <Link href="/add" className="text-sm font-bold text-sky-deep hover:underline">
              Add material
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {paths.map(({ material, progress, path }) => {
              const strong = progress.filter((p) => p.status === "strong").length;
              const exam = exams.find((e) => e.materialId === material.id);
              return (
                <li key={material.id}>
                  <Link
                    href={`/material?id=${material.id}`}
                    className="flex h-full flex-col rounded-3xl border-2 border-line bg-white p-4 transition hover:-translate-y-0.5 hover:border-line-strong"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", CARD_SOFT[material.color])}>{material.subject ?? "My notes"}</span>
                      {exam && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-cherry-deep">
                          <IconCalendar size={14} /> {countdownLabel(daysUntil(exam.date, stats.today))}
                        </span>
                      )}
                    </span>
                    <span className="mt-2 line-clamp-2 font-display text-lg font-bold leading-snug">{material.title}</span>
                    <span className="mt-auto pt-3 text-xs font-bold text-ink-soft">
                      {path.completed}/{path.total} topics done · {strong} strong
                    </span>
                    <span className="mt-1.5 flex gap-1" aria-hidden="true">
                      {progress.map((p) => (
                        <span
                          key={p.topicId}
                          className={cx(
                            "h-2 flex-1 rounded-full",
                            p.status === "strong" ? "bg-leaf" : p.status === "learning" ? "bg-sun" : p.status === "weak" ? "bg-cherry" : "bg-ink/10",
                          )}
                        />
                      ))}
                    </span>
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                href="/add"
                className="flex h-full min-h-32 flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-line-strong p-4 font-bold text-ink-soft transition hover:border-orange hover:text-orange-deep"
              >
                <IconPlus size={26} />
                Add your own notes
              </Link>
            </li>
          </ul>
        </section>
      </div>

      {/* right rail */}
      <aside className="flex min-w-0 flex-col gap-4" aria-label="Your progress">
        <div className="grid grid-cols-3 gap-2">
          <Stat icon={<IconFlame size={22} />} value={stats.streakDays} label="day streak" tone={stats.activeToday ? "text-orange-deep" : "text-ink-faint"} />
          <Stat icon={<IconBolt size={22} />} value={stats.xp} label="total XP" tone="text-sun-deep" />
          <Stat icon={<IconCrownBadge level={stats.level} />} value={`Lv ${stats.level}`} label="level" tone="text-grape-deep" />
        </div>

        <RailCard title="Level progress">
          <div className="flex items-center justify-between text-sm font-bold">
            <span>Level {stats.level}</span>
            <span className="text-ink-soft">
              {stats.xpIntoLevel}/{stats.xpForNext} XP
            </span>
          </div>
          <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-grape transition-all" style={{ width: `${Math.round(stats.progress * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-ink-soft">{stats.xpForNext - stats.xpIntoLevel} XP to level {stats.level + 1}</p>
        </RailCard>

        <RailCard title="Daily quests" icon={<IconTarget size={18} />}>
          <ul className="flex flex-col gap-3">
            {stats.quests.map((q) => {
              const done = q.progress >= q.target;
              return (
                <li key={q.id} className="flex items-center gap-3">
                  <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", done ? "bg-leaf text-ink" : "bg-sun-soft text-sun-deep")}>
                    {done ? <IconCheck size={18} /> : <IconBolt size={18} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{q.title}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                        <span className={cx("block h-full rounded-full", done ? "bg-leaf" : "bg-sun")} style={{ width: `${(q.progress / q.target) * 100}%` }} />
                      </span>
                      <span className="text-xs font-bold text-ink-soft">
                        {q.progress}/{q.target}
                      </span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </RailCard>

        <RailCard
          title="Upcoming exams"
          icon={<IconCalendar size={18} />}
          action={
            <Link href="/plan" className="text-xs font-bold text-sky-deep hover:underline">
              Plan
            </Link>
          }
        >
          {exams.length === 0 ? (
            <p className="text-sm text-ink-soft">
              No exams yet.{" "}
              <Link href="/plan" className="font-bold text-sky-deep hover:underline">
                Add one
              </Link>{" "}
              to get a study plan and reminders.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {exams.slice(0, 3).map((e) => {
                const d = daysUntil(e.date, stats.today);
                return (
                  <li key={e.id} className="flex items-center gap-3">
                    <span className={cx("flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl leading-none", d <= 3 ? "bg-cherry-soft text-cherry-deep" : "bg-sky-soft text-sky-deep")}>
                      <span className="font-display text-base font-bold">{new Date(e.date + "T00:00").getDate()}</span>
                      <span className="text-[0.6rem] font-bold uppercase">{new Date(e.date + "T00:00").toLocaleDateString("en-GB", { month: "short" })}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{e.title}</span>
                      <span className="text-xs text-ink-soft">{countdownLabel(d)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </RailCard>

        <RailCard title="Badges" icon={<IconTrophy size={18} />}>
          <ul className="grid grid-cols-3 gap-2">
            {stats.badges.map((b) => (
              <li key={b.id} title={b.description} className={cx("flex flex-col items-center gap-1 rounded-2xl p-2 text-center", b.unlocked ? "bg-sun-soft" : "bg-ink/5")}>
                <span className={cx("flex h-9 w-9 items-center justify-center rounded-full", b.unlocked ? "bg-sun text-ink shadow-[0_3px_0_var(--color-sun-deep)]" : "bg-ink/10 text-ink-faint")}>
                  {b.unlocked ? <IconStar size={18} /> : <IconLock size={16} />}
                </span>
                <span className={cx("text-[0.7rem] font-bold leading-tight", !b.unlocked && "text-ink-faint")}>{b.title}</span>
              </li>
            ))}
          </ul>
        </RailCard>
      </aside>
    </div>
  );
}

function nodeTitle(n: ReturnType<typeof buildPath>["current"]) {
  if (!n) return "";
  if (n.type === "topic") return `${n.topic.title} · lesson ${Math.min(n.lessonsDone + 1, 3)} of 3`;
  if (n.type === "review") return `Unit ${n.unit} review`;
  return "Final check";
}

function Stat({ icon, value, label, tone }: { icon: React.ReactNode; value: React.ReactNode; label: string; tone: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border-2 border-line bg-white px-1 py-2.5 text-center">
      <span className={tone}>{icon}</span>
      <span className="mt-0.5 font-display text-lg font-bold leading-tight">{value}</span>
      <span className="text-[0.7rem] font-bold text-ink-soft">{label}</span>
    </div>
  );
}

function IconCrownBadge({ level }: { level: number }) {
  return (
    <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-grape text-[0.65rem] font-bold text-white" aria-hidden="true">
      {level}
    </span>
  );
}

function RailCard({ title, icon, action, children }: { title: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border-2 border-line bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 font-display text-base font-bold">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
