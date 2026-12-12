"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAllProgress, useStats, useMaterials } from "@/lib/hooks";
import { uid, updateProfile, useStore } from "@/lib/store";
import { addDays, dayKey, xpByDay } from "@/lib/gamification";
import { buildIcs, countdownLabel, daysUntil, sortedExams, studiedDays, studyPlan } from "@/lib/plan";
import type { Exam } from "@/lib/types";
import { DeskCalendar } from "../desk-calendar";
import { Art } from "../art";
import { Mascot } from "../mascot";
import { PageHeader } from "../shell";
import { IconDownload, IconPlus, IconTrash } from "../icons";
import { Button, cx } from "../ui";
import { useT } from "@/lib/i18n";

export function PlanView() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const materials = useMaterials();
  const answers = useStore((s) => s.answers);
  const sessions = useStore((s) => s.sessions);
  const all = useAllProgress();
  const stats = useStats();
  const today = stats.today;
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
    for (const { exam, plan } of plans) for (const d of plan) m.set(d.date, [...(m.get(d.date) ?? []), { exam: exam.title, topics: d.topics.map((x) => t(x.title)) }]);
    return m;
  }, [plans, t]);

  function saveExam() {
    if (!draft || !draft.title.trim() || !draft.date) return;
    const rest = profile.exams.filter((e) => e.id !== draft.id);
    updateProfile({ exams: [...rest, { ...draft, title: draft.title.trim() }] });
    setDraft(null);
  }

  function downloadIcs() {
    const ics = buildIcs(plans.map(({ exam, plan, material }) => ({ exam, plan, materialTitle: material?.title })), t);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "understudy-study-plan.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const sel = {
    exam: profile.exams.find((e) => e.date === selected),
    plan: planDays.get(selected) ?? [],
    due: selected >= today ? (dueDays.get(selected) ?? []) : [],
    xp: xpDays.get(selected) ?? 0,
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-5 sm:px-8 lg:pt-10">
      <PageHeader
        title={t("Exam plan")}
        subtitle={t("Tap a day to see it or add an exam. Drag a circled exam to move it.")}
        action={
          <div className="flex flex-wrap gap-2">
            <Button tone="white" size="sm" onClick={downloadIcs} disabled={!exams.length}>
              <IconDownload size={18} />{" "}{t("Send to my calendar")}
            </Button>
            <Button size="sm" onClick={() => setDraft({ id: uid("e"), title: "", date: addDays(today, 7) })}>
              <IconPlus size={18} />{" "}{t("Add exam")}
            </Button>
          </div>
        }
      />

      {draft && (
        <div className="card mb-5 grid animate-pop grid-cols-1 gap-2 p-4 sm:grid-cols-[1fr_10rem_14rem_auto]">
          <input
            autoFocus
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder={t("Exam name, e.g. Biology final")}
            aria-label={t("Exam name")}
            className="h-12 field px-3"
          />
          <input
            type="date"
            value={draft.date}
            min={today}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            aria-label={t("Exam date")}
            className="h-12 field px-3"
          />
          <select
            value={draft.materialId ?? ""}
            onChange={(e) => setDraft({ ...draft, materialId: e.target.value || undefined })}
            aria-label={t("Material for this exam")}
            className="h-12 field px-3"
          >
            <option value="">{t("No material yet")}</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button onClick={saveExam} disabled={!draft.title.trim()}>
              {t("Save")}
            </Button>
            <Button tone="ghost" onClick={() => setDraft(null)}>
              {t("Cancel")}
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <DeskCalendar
            today={today}
            selected={selected}
            onSelect={setSelected}
            exams={profile.exams}
            onMoveExam={(exam, date) => updateProfile({ exams: profile.exams.map((e) => (e.id === exam.id ? { ...e, date } : e)) })}
            studied={studied}
            planned={planDays}
            due={dueDays}
          />

          {/* the selected day, on a sticky note */}
          <div className="relative mt-12 flex items-end gap-2">
            <div key={selected} className="min-w-0 flex-1 -rotate-1 animate-pop rounded-sm bg-[#ffe988] p-5 shadow-[var(--shadow-lift)]">
              <span aria-hidden="true" className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-2 bg-white/60" />
              <p className="t-title">
                {new Date(selected + "T00:00").toLocaleDateString(t.locale, { weekday: "long", day: "numeric", month: "long" })}
                {selected === today && <span className="t-foot ml-2 rounded-full bg-brand px-2.5 py-0.5 text-white">{t("Today")}</span>}
              </p>
              {!sel.exam && !sel.plan.length && !sel.due.length && !sel.xp && <p className="mt-1">{t("Nothing planned for this day.")}</p>}
              {sel.exam && <p className="t-head mt-2 text-cherry-deep">{t("Exam: {0}", sel.exam.title)}</p>}
              {sel.xp > 0 && (
                <p className="mt-2 flex items-center gap-1.5 font-bold">
                  <Art name="flame" size={24} />{" "}{t("You studied and earned {0} XP", sel.xp)}
                </p>
              )}
              {sel.plan.map((p) => (
                <div key={p.exam} className="mt-2">
                  <p className="t-foot">{t("Study for {0}", p.exam)}</p>
                  <ul className="mt-0.5 list-inside list-disc font-bold">
                    {p.topics.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {sel.due.length > 0 && <p className="mt-2 font-bold">{t("Review due: {0}", sel.due.join(", "))}</p>}
              {selected >= today && !sel.exam && (
                <button
                  onClick={() => {
                    setDraft({ id: uid("e"), title: "", date: selected });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-4 font-bold text-white transition active:scale-95"
                >
                  <IconPlus size={18} />{" "}{t("Add an exam on this day")}
                </button>
              )}
            </div>
            <Mascot pose={sel.exam ? "hero" : sel.plan.length ? "highlight" : "calendar"} size={150} className="max-sm:hidden" />
          </div>
        </div>

        {/* exams & plans */}
        <div className="flex min-w-0 flex-col gap-4">
          {exams.length === 0 && (
            <div className="flex flex-col items-center text-center">
              <Mascot pose="calendar" size={190} />
              <p className="t-title mt-2 rounded-full bg-white/85 px-4 py-1">{t("No upcoming exams")}</p>
              <p className="mt-2 max-w-64 rounded-2xl bg-white/85 px-4 py-2">{t("Tap a day on the calendar to add one and get a study plan.")}</p>
            </div>
          )}
          {plans.map(({ exam, material, plan }) => {
            const d = daysUntil(exam.date, today);
            return (
              <section key={exam.id} className="card p-5">
                <div className="flex items-start gap-3">
                  <span className={cx("flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full leading-none text-white", d <= 7 ? "bg-cherry-deep" : "bg-sky-deep")}>
                    <span className="font-display text-2xl font-bold">{Math.max(0, d)}</span>
                    <span className="text-[0.6rem] font-bold uppercase">{d === 1 ? t("day") : t("days")}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="t-head">{exam.title}</h2>
                    <p className="text-sm text-ink-soft">
                      {new Date(exam.date + "T00:00").toLocaleDateString(t.locale, { weekday: "short", day: "numeric", month: "short" })} · {countdownLabel(d, t)}
                    </p>
                    {material ? (
                      <Link href={`/material?id=${material.id}`} className="text-sm font-bold text-sky-deep hover:underline">
                        {material.title}
                      </Link>
                    ) : (
                      <p className="text-sm font-semibold text-ink-faint">{t("No material linked")}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      onClick={() => setDraft(exam)}
                      className="min-h-10 rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-ink/5"
                    >
                      {t("Edit")}
                    </button>
                    <button
                      onClick={() => updateProfile({ exams: profile.exams.filter((e) => e.id !== exam.id) })}
                      aria-label={t("Delete {0}", exam.title)}
                      className="flex min-h-10 items-center justify-center rounded-full px-2 text-ink-soft hover:bg-cherry-soft hover:text-cherry-deep"
                    >
                      <IconTrash size={16} />
                    </button>
                  </div>
                </div>
                {material && (
                  <ol className="mt-3 flex flex-col divide-y divide-line">
                    {plan.length === 0 && <li className="text-sm text-ink-soft">{t("Every topic is strong. Keep it fresh with a final check.")}</li>}
                    {plan.slice(0, 5).map((day) => (
                      <li key={day.date} className="flex items-start gap-2 py-2 text-sm">
                        <span className="w-16 shrink-0 font-bold">
                          {day.date === today ? t("Today") : new Date(day.date + "T00:00").toLocaleDateString(t.locale, { weekday: "short", day: "numeric" })}
                        </span>
                        <span className="min-w-0 font-semibold">{day.topics.map((x) => t(x.title)).join(", ")}</span>
                      </li>
                    ))}
                    {plan.length > 5 && <li className="text-xs font-bold text-ink-soft">{t("+{0} more days in the calendar", plan.length - 5)}</li>}
                  </ol>
                )}
              </section>
            );
          })}

          <p className="rounded-2xl bg-white/85 px-4 py-3 text-sm">
            <b>{t("Send to my calendar")}</b>{" "}{t("adds alerts on your phone a week and a day before each exam, and 15 minutes before each study session.")}
          </p>

          {past.length > 0 && <p className="t-foot w-fit rounded-full bg-white/85 px-3 py-1">{t("Past exams hidden: {0}", past.length)}</p>}
        </div>
      </div>
    </div>
  );
}
