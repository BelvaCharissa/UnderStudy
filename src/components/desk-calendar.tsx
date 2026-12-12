"use client";

import { useMemo, useRef, useState } from "react";
import { addDays, dayKey } from "@/lib/gamification";
import type { Exam } from "@/lib/types";
import { IconArrowLeft, IconArrowRight, IconCheck } from "./icons";
import { cx } from "./ui";
import { useT } from "@/lib/i18n";

/** Monday first: 1 January 2024 was a Monday. */
const weekdays = (locale: string) => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1).toLocaleDateString(locale, { weekday: "short" }));

interface Props {
  today: string;
  selected: string;
  onSelect: (day: string) => void;
  exams: Exam[];
  onMoveExam: (exam: Exam, day: string) => void;
  studied: Set<string>;
  planned: Map<string, unknown>;
  due: Map<string, unknown>;
}

/**
 * A spiral-bound desk calendar. Pages flip with the arrows or a swipe, days can be tapped,
 * and an exam can be dragged to another day (pointer events, so it works with a finger too).
 */
export function DeskCalendar({ today, selected, onSelect, exams, onMoveExam, studied, planned, due }: Props) {
  const t = useT();
  const [page, setPage] = useState({ month: today.slice(0, 7), dir: 1 });
  const [drag, setDrag] = useState<{ exam: Exam; x: number; y: number; over: string | null } | null>(null);
  const swipe = useRef<number | null>(null);
  const justMoved = useRef(false); // the click that follows a drag belongs to the old day
  const examDays = useMemo(() => new Map(exams.map((e) => [e.date, e])), [exams]);

  const [y, m] = page.month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const start = addDays(dayKey(first), -((first.getDay() + 6) % 7));
  const weeks = Math.ceil((((first.getDay() + 6) % 7) + new Date(y, m, 0).getDate()) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  function flip(dir: 1 | -1) {
    const d = new Date(y, m - 1 + dir, 1);
    setPage({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, dir });
  }

  const dayAt = (x: number, yy: number) => document.elementFromPoint(x, yy)?.closest<HTMLElement>("[data-day]")?.dataset.day ?? null;

  return (
    <section aria-label={t("Calendar")} className="relative select-none pt-5">
      {/* spiral rings */}
      <div aria-hidden="true" className="absolute inset-x-8 top-0 z-10 flex justify-between">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={cx("h-10 w-3.5 rounded-full border-[3px] border-[#8d8aa8] bg-linear-to-b from-white to-[#c9c6de]", i % 2 === 1 && "max-sm:hidden")} />
        ))}
      </div>
      {/* pages underneath */}
      <div aria-hidden="true" className="absolute inset-x-3 -bottom-2 top-10 rounded-3xl bg-white/70 shadow-[var(--shadow-soft)]" />
      <div aria-hidden="true" className="absolute inset-x-1.5 -bottom-1 top-10 rounded-3xl bg-white/85 shadow-[var(--shadow-soft)]" />

      <div
        key={page.month}
        className={cx("relative overflow-hidden rounded-3xl bg-white shadow-[var(--shadow-lift)]", page.dir > 0 ? "flip-next" : "flip-prev")}
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => {
          swipe.current = e.clientX;
        }}
        onPointerUp={(e) => {
          const dx = swipe.current === null ? 0 : e.clientX - swipe.current;
          swipe.current = null;
          if (!drag && Math.abs(dx) > 60) flip(dx < 0 ? 1 : -1);
        }}
      >
        <div className="flex items-center justify-between bg-brand px-3 pb-3 pt-7 text-white">
          <button onClick={() => flip(-1)} aria-label={t("Previous month")} className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-90">
            <IconArrowLeft size={22} />
          </button>
          <div className="text-center">
            <h2 className="t-title" aria-live="polite">
              {first.toLocaleDateString(t.locale, { month: "long" })}
            </h2>
            <p className="t-foot">{y}</p>
          </div>
          <button onClick={() => flip(1)} aria-label={t("Next month")} className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/15 active:scale-90">
            <IconArrowRight size={22} />
          </button>
        </div>

        <div className="p-3 sm:p-5">
          <div className="grid grid-cols-7 text-center">
            {weekdays(t.locale).map((d, i) => (
              <span key={d} className={cx("t-foot py-2", i > 4 ? "text-cherry-deep" : "text-ink-soft")}>
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d) => {
              const exam = examDays.get(d);
              const did = studied.has(d);
              const isToday = d === today;
              const on = selected === d;
              const inMonth = d.startsWith(page.month);
              return (
                <button
                  key={d}
                  type="button"
                  data-day={d}
                  aria-pressed={on}
                  aria-label={`${new Date(d + "T00:00").toLocaleDateString(t.locale, { day: "numeric", month: "long" })}${exam ? t(", exam: {0}", exam.title) : ""}${planned.has(d) ? t(", study day") : ""}${did ? t(", studied") : ""}`}
                  onClick={() => {
                    if (justMoved.current) justMoved.current = false;
                    else onSelect(d);
                  }}
                  style={exam ? { touchAction: "none", cursor: "grab" } : undefined}
                  onPointerDown={(e) => {
                    if (!exam || exam.date < today) return;
                    e.stopPropagation();
                    justMoved.current = false;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDrag({ exam, x: e.clientX, y: e.clientY, over: d });
                  }}
                  onPointerMove={(e) => drag && setDrag({ ...drag, x: e.clientX, y: e.clientY, over: dayAt(e.clientX, e.clientY) })}
                  onPointerUp={(e) => {
                    if (!drag) return;
                    e.stopPropagation();
                    const to = dayAt(e.clientX, e.clientY);
                    if (to && to !== drag.exam.date && to >= today) {
                      justMoved.current = true;
                      onMoveExam(drag.exam, to);
                      onSelect(to);
                    }
                    setDrag(null);
                  }}
                  onPointerCancel={() => setDrag(null)}
                  className={cx("relative flex aspect-square items-center justify-center transition active:scale-90 sm:aspect-[1.25]", !inMonth && "opacity-35")}
                >
                  <span
                    className={cx(
                      "flex h-10 w-10 items-center justify-center rounded-full text-[1.0625rem] font-bold transition sm:h-12 sm:w-12",
                      on ? "bg-brand text-white" : isToday ? "bg-brand-soft text-brand-deep" : planned.has(d) ? "bg-sky-soft" : "hover:bg-ink/6",
                      drag && drag.over === d && d !== drag.exam.date && d >= today && "scale-110 bg-cherry-soft text-ink",
                    )}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {exam && (
                    <svg viewBox="0 0 60 60" className="pointer-events-none absolute h-14 w-14 sm:h-16 sm:w-16" aria-hidden="true">
                      <path className="marker" pathLength="1" d="M33 5C14 3 4 17 6 32c2 16 17 24 31 21 14-3 21-17 17-31C51 9 38 4 24 8" fill="none" stroke="var(--color-cherry)" strokeWidth="4.5" strokeLinecap="round" />
                    </svg>
                  )}
                  {did && (
                    <span className="absolute bottom-0 right-0 flex h-5 w-5 -rotate-12 items-center justify-center rounded-full bg-leaf-deep text-white sm:right-2">
                      <IconCheck size={13} />
                    </span>
                  )}
                  {due.has(d) && d >= today && !exam && <span className="absolute bottom-0.5 h-1.5 w-1.5 rounded-full bg-grape-deep" />}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 t-foot text-ink-soft">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-[3px] border-cherry" />{" "}{t("Exam, drag to move")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-sky/60" />{" "}{t("Planned")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-leaf-deep" />{" "}{t("Studied")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-grape-deep" />{" "}{t("Review due")}
            </span>
          </div>
        </div>
      </div>

      {drag && drag.over !== drag.exam.date && (
        <span className="t-foot pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-14 rounded-full bg-cherry-deep px-4 py-2 text-white shadow-[var(--shadow-lift)]" style={{ left: drag.x, top: drag.y }}>
          {drag.exam.title}
        </span>
      )}
    </section>
  );
}
