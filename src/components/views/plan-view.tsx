"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAllProgress, useStats } from "@/lib/hooks";
import { uid, updateProfile, useStore } from "@/lib/store";
import { addDays, dayKey, xpByDay } from "@/lib/gamification";
import { buildIcs, countdownLabel, daysUntil, sortedExams, studiedDays, studyPlan } from "@/lib/plan";
import type { Exam } from "@/lib/types";
import { PageHeader } from "../shell";
import { IconArrowLeft, IconArrowRight, IconDownload, IconFlame, IconPlus, IconTrash } from "../icons";
import { Button, cx } from "../ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function PlanView() {
  const profile = useStore((s) => s.profile);
  const materials = useStore((s) => s.materials);
  const answers = useStore((s) => s.answers);
  const sessions = useStore((s) => s.sessions);
  const all = useAllProgress();
  const stats = useStats();
  const today = stats.today;
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [draft, setDraft] = useState<Exam | null>(null);

  const exams = sortedExams(profile.exams, today);
  const past = profile.exams.filter((e) => e.date < today);
  const plans = useMemo(
    () =>
      exams.map((exam) => {
        const entry = all.find((a) => a.material.id === exam.materialId);
        return { exam, material: entry?.material, plan: studyPlan(exam, entry?.material, entry?.progress ?? [], today) };
      }),
    [exams, all, today],
  );
  const studied = useMemo(() => studiedDays(answers), [answers]);
  const xpDays = useMemo(() => xpByDay(answers, sessions), [answers, sessions]);
  const dueDays = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const { material, progress } of all)
      for (const p of progress)
        if (p.dueAt) {
          const k = dayKey(Math.max(p.dueAt, Date.parse(today + "T00:00")));
          m.set(k, [...(m.get(k) ?? []), material.topics.find((t) => t.id === p.topicId)?.title ?? ""]);
        }
    return m;
  }, [all, today]);
  const planDays = useMemo(() => {
    const m = new Map<string, { exam: string; topics: string[] }[]>();
    for (const { exam, plan } of plans) for (const d of plan) m.set(d.date, [...(m.get(d.date) ?? []), { exam: exam.title, topics: d.topics.map((t) => t.title) }]);
    return m;
  }, [plans]);
  const examDays = useMemo(() => new Map(profile.exams.map((e) => [e.date, e])), [profile.exams]);

  const cells = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const start = addDays(dayKey(first), -lead);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);
  const monthLabel = new Date(month + "-01T00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  function shiftMonth(n: number) {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + n, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  function saveExam() {
    if (!draft || !draft.title.trim() || !draft.date) return;
    const rest = profile.exams.filter((e) => e.id !== draft.id);
    updateProfile({ exams: [...rest, { ...draft, title: draft.title.trim() }] });
    setDraft(null);
  }

  function downloadIcs() {
    const ics = buildIcs(plans.map(({ exam, plan, material }) => ({ exam, plan, materialTitle: material?.title })));
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "understudy-study-plan.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const sel = {
    exam: examDays.get(selected),
    plan: planDays.get(selected) ?? [],
    due: selected >= today ? (dueDays.get(selected) ?? []) : [],
    xp: xpDays.get(selected) ?? 0,
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:py-7">
      <PageHeader
        title="Exam plan"
        subtitle="Your exams, a day-by-day plan to get ready, and reminders for your calendar."
        action={
          <div className="flex flex-wrap gap-2">
            <Button tone="white" size="sm" onClick={downloadIcs} disabled={!exams.length}>
              <IconDownload size={18} /> Add reminders to my calendar
            </Button>
            <Button size="sm" onClick={() => setDraft({ id: uid("e"), title: "", date: addDays(today, 7) })}>
              <IconPlus size={18} /> Add exam
            </Button>
          </div>
        }
      />

      {draft && (
        <div className="mb-5 grid grid-cols-1 gap-2 rounded-3xl border-2 border-orange bg-white p-4 sm:grid-cols-[1fr_10rem_14rem_auto]">
          <input
            autoFocus
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Exam name, e.g. Biology final"
            aria-label="Exam name"
            className="h-12 rounded-xl border-2 border-line px-3 outline-none focus:border-grape"
          />
          <input
            type="date"
            value={draft.date}
            min={today}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            aria-label="Exam date"
            className="h-12 rounded-xl border-2 border-line px-3 outline-none focus:border-grape"
          />
          <select
            value={draft.materialId ?? ""}
            onChange={(e) => setDraft({ ...draft, materialId: e.target.value || undefined })}
            aria-label="Material for this exam"
            className="h-12 rounded-xl border-2 border-line bg-white px-3 outline-none focus:border-grape"
          >
            <option value="">No material yet</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button onClick={saveExam} disabled={!draft.title.trim()}>
              Save
            </Button>
            <Button tone="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* calendar */}
        <section className="rounded-3xl border-2 border-line bg-white p-4" aria-label="Calendar">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => shiftMonth(-1)} aria-label="Previous month" className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-ink/5">
              <IconArrowLeft size={20} />
            </button>
            <h2 className="font-display text-xl font-bold">{monthLabel}</h2>
            <button onClick={() => shiftMonth(1)} aria-label="Next month" className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-ink/5">
              <IconArrowRight size={20} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-ink-faint">
            {WEEKDAYS.map((d) => (
              <span key={d} className="py-1">
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d) => {
              const inMonth = d.startsWith(month);
              const exam = examDays.get(d);
              const plan = planDays.get(d);
              const did = studied.has(d);
              const isToday = d === today;
              return (
                <button
                  key={d}
                  onClick={() => setSelected(d)}
                  aria-pressed={selected === d}
                  aria-label={`${d}${exam ? `, exam: ${exam.title}` : ""}${plan ? ", study day" : ""}${did ? ", studied" : ""}`}
                  className={cx(
                    "relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-bold transition sm:aspect-[1.2]",
                    !inMonth && "opacity-35",
                    exam ? "bg-cherry text-ink" : did ? "bg-orange-soft" : plan ? "bg-sky-soft" : "hover:bg-ink/5",
                    selected === d && "ring-[3px] ring-grape",
                    isToday && !exam && "border-2 border-orange",
                  )}
                >
                  {Number(d.slice(8))}
                  <span className="absolute bottom-1 flex gap-0.5">
                    {did && <span className="h-1.5 w-1.5 rounded-full bg-orange" />}
                    {plan && !exam && <span className="h-1.5 w-1.5 rounded-full bg-sky" />}
                    {dueDays.has(d) && d >= today && <span className="h-1.5 w-1.5 rounded-full bg-grape" />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-ink-soft">
            <Legend className="bg-cherry" label="Exam" />
            <Legend className="bg-orange" label="Studied" />
            <Legend className="bg-sky" label="Planned" />
            <Legend className="bg-grape" label="Review due" />
          </div>

          <div className="mt-4 rounded-2xl bg-paper p-4">
            <p className="font-display text-lg font-bold">
              {new Date(selected + "T00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
              {selected === today && <span className="ml-2 rounded-full bg-orange px-2 py-0.5 text-xs text-ink">Today</span>}
            </p>
            {!sel.exam && !sel.plan.length && !sel.due.length && !sel.xp && <p className="mt-1 text-sm text-ink-soft">Nothing planned for this day.</p>}
            {sel.exam && <p className="mt-2 font-bold text-cherry-deep">Exam: {sel.exam.title}</p>}
            {sel.xp > 0 && (
              <p className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-orange-deep">
                <IconFlame size={16} /> Studied · {sel.xp} XP
              </p>
            )}
            {sel.plan.map((p) => (
              <div key={p.exam} className="mt-2">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">For {p.exam}</p>
                <ul className="mt-1 list-inside list-disc text-sm font-semibold">
                  {p.topics.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            ))}
            {sel.due.length > 0 && <p className="mt-2 text-sm font-semibold text-grape-deep">Review due: {sel.due.join(", ")}</p>}
          </div>
        </section>

        {/* exams & plans */}
        <div className="flex min-w-0 flex-col gap-4">
          {exams.length === 0 && (
            <div className="rounded-3xl border-2 border-dashed border-line-strong p-5 text-center">
              <Image src="/mascot/feature-calendar.webp" alt="" width={140} height={140} className="mx-auto h-28 w-auto" />
              <p className="mt-2 font-bold">No upcoming exams</p>
              <p className="text-sm text-ink-soft">Add an exam to get a countdown, a study plan and reminders.</p>
            </div>
          )}
          {plans.map(({ exam, material, plan }) => {
            const d = daysUntil(exam.date, today);
            return (
              <section key={exam.id} className="rounded-3xl border-2 border-line bg-white p-4">
                <div className="flex items-start gap-3">
                  <span className={cx("flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl leading-none", d <= 3 ? "bg-cherry text-ink" : "bg-sky-soft text-sky-deep")}>
                    <span className="font-display text-2xl font-bold">{Math.max(0, d)}</span>
                    <span className="text-[0.6rem] font-bold uppercase">{d === 1 ? "day" : "days"}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-lg font-bold">{exam.title}</h2>
                    <p className="text-sm text-ink-soft">
                      {new Date(exam.date + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} · {countdownLabel(d)}
                    </p>
                    {material ? (
                      <Link href={`/material?id=${material.id}`} className="text-sm font-bold text-sky-deep hover:underline">
                        {material.title}
                      </Link>
                    ) : (
                      <p className="text-sm font-semibold text-ink-faint">No material linked</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      onClick={() => setDraft(exam)}
                      className="rounded-lg px-2 py-1 text-xs font-bold text-ink-soft hover:bg-ink/5"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => updateProfile({ exams: profile.exams.filter((e) => e.id !== exam.id) })}
                      aria-label={`Delete ${exam.title}`}
                      className="flex justify-center rounded-lg px-2 py-1 text-ink-soft hover:bg-cherry-soft hover:text-cherry-deep"
                    >
                      <IconTrash size={16} />
                    </button>
                  </div>
                </div>
                {material && (
                  <ol className="mt-3 flex flex-col gap-1.5">
                    {plan.length === 0 && <li className="text-sm text-ink-soft">Every topic is strong. Keep it fresh with a final check.</li>}
                    {plan.slice(0, 5).map((day) => (
                      <li key={day.date} className="flex items-start gap-2 rounded-xl bg-paper px-3 py-2 text-sm">
                        <span className="w-16 shrink-0 font-bold">
                          {day.date === today ? "Today" : new Date(day.date + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}
                        </span>
                        <span className="min-w-0 font-semibold">{day.topics.map((t) => t.title).join(", ")}</span>
                      </li>
                    ))}
                    {plan.length > 5 && <li className="text-xs font-bold text-ink-soft">+{plan.length - 5} more days in the calendar</li>}
                  </ol>
                )}
              </section>
            );
          })}

          <div className="flex items-start gap-3 rounded-2xl bg-grape-soft p-4 text-sm">
            <Image src="/mascot/feature-calendar.webp" alt="" width={72} height={72} className="h-16 w-auto shrink-0" />
            <p>
              <b>Reminders:</b> Understudy reminds you on your home screen when an exam is a week away. Tap <i>Add reminders to my calendar</i> to get alerts on your phone a week and a day before each exam, and 15 minutes before each study session.
            </p>
          </div>

          {past.length > 0 && <p className="text-xs font-bold text-ink-faint">{past.length} past exam{past.length === 1 ? "" : "s"} hidden.</p>}
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cx("h-2.5 w-2.5 rounded-full", className)} />
      {label}
    </span>
  );
}
