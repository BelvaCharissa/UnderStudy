"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAllProgress, useDue, useStats } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { countdownLabel, daysUntil, sortedExams } from "@/lib/plan";
import { playSound } from "@/lib/sound";
import { useStore } from "@/lib/store";
import { Art, type ArtName } from "./art";
import { IconBell, IconClose } from "./icons";
import { TOUR_DONE_EVENT } from "./tour";
import { cx } from "./ui";

interface Notice {
  id: string;
  art: ArtName;
  title: string;
  body: string;
  href: string;
  urgent: boolean;
}

/** What needs the learner's attention now, most urgent first. */
function useNotices(): Notice[] {
  const t = useT();
  const all = useAllProgress();
  const due = useDue();
  const stats = useStats();
  const exams = useStore((s) => s.profile.exams);
  return useMemo(() => {
    const list: Notice[] = [];
    for (const exam of sortedExams(exams, stats.today)) {
      const days = daysUntil(exam.date, stats.today);
      const book = all.find((a) => a.material.id === exam.materialId);
      const left = book?.progress.filter((p) => p.status !== "strong").length ?? 0;
      if (days > 3 || (book && left === 0)) continue;
      list.push({
        id: `exam-${exam.id}-${days}`,
        art: "calendar",
        title: `${exam.title}: ${countdownLabel(days, t)}`,
        body: book ? t("{0} topics still need work. Start with the hardest one.", left) : t("Link a book to this exam to get a study plan."),
        href: book ? `/material?id=${book.material.id}` : "/plan",
        urgent: true,
      });
    }
    for (const d of due) {
      list.push({
        id: `due-${d.material.id}-${d.progress.topicId}-${stats.today}`,
        art: "bolt",
        title: t("Review today: {0}", d.topic.title),
        body: t("You found this hard before. A short review now helps it stick."),
        href: `/practice?id=${d.material.id}&mode=due`,
        urgent: true,
      });
    }
    for (const { material, progress } of all) {
      for (const p of progress) {
        if (p.status !== "weak" || due.some((d) => d.material.id === material.id && d.progress.topicId === p.topicId)) continue;
        list.push({
          id: `weak-${material.id}-${p.topicId}`,
          art: "wand",
          title: t("Needs work: {0}", material.topics.find((x) => x.id === p.topicId)?.title ?? ""),
          body: t("Two low scores in {0}. Practise it while it is fresh.", material.title),
          href: `/practice?id=${material.id}&mode=weak`,
          urgent: true,
        });
      }
    }
    if (!stats.activeToday && stats.streakDays > 0) {
      list.push({ id: `streak-${stats.today}`, art: "flame", title: t("Keep your {0}-day streak", stats.streakDays), body: t("One short lesson today is enough."), href: "/home", urgent: false });
    }
    return list;
  }, [all, due, exams, stats, t]);
}

function NoticeLink({ notice, onOpen }: { notice: Notice; onOpen: () => void }) {
  return (
    <Link href={notice.href} onClick={onOpen} className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-brand-soft active:scale-[0.98]">
      <Art name={notice.art} size={42} />
      <span className="min-w-0 flex-1">
        <b className="block leading-tight">{notice.title}</b>
        <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{notice.body}</span>
      </span>
    </Link>
  );
}

export function NotificationBell() {
  const t = useT();
  const notices = useNotices();
  const [open, setOpen] = useState(false);
  const urgent = notices.filter((n) => n.urgent).length;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        data-tour="bell"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={t("Notifications, {0} to look at", notices.length)}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-brand-deep shadow-[var(--shadow-soft)] transition hover:scale-105 active:scale-90"
      >
        <IconBell size={22} />
        {notices.length > 0 && (
          <span className={cx("absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold text-white", urgent ? "bg-cherry-deep" : "bg-brand")}>{notices.length}</span>
        )}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)}>
            <section
              role="dialog"
              aria-label={t("Notifications")}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-3 top-16 max-h-[70dvh] animate-rise overflow-y-auto rounded-3xl bg-white p-3 shadow-[var(--shadow-lift)] sm:left-auto sm:w-96 lg:left-68 lg:right-auto lg:top-5"
            >
              <h2 className="t-title px-2 pb-1 pt-1">{t("Notifications")}</h2>
              {notices.length ? (
                notices.slice(0, 8).map((n) => <NoticeLink key={n.id} notice={n} onOpen={() => setOpen(false)} />)
              ) : (
                <p className="px-2 pb-2 text-ink-soft">{t("All caught up. Studdy will tell you when something needs a review.")}</p>
              )}
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Slides in with a chime when something urgent appears. Each notice is announced once per visit. */
export function NotificationToast({ paused }: { paused: boolean }) {
  const t = useT();
  const notices = useNotices();
  const [shown, setShown] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (paused) return;
    const wait = setTimeout(() => {
      const told: string[] = JSON.parse(sessionStorage.getItem("understudy-told") ?? "[]");
      const fresh = notices.filter((n) => n.urgent && !told.includes(n.id));
      if (!fresh.length) return;
      sessionStorage.setItem("understudy-told", JSON.stringify([...told, ...fresh.map((n) => n.id)]));
      setShown(fresh[0].id);
      playSound("notify");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShown(null), 9000);
    }, 1200);
    return () => clearTimeout(wait);
  }, [notices, paused]);

  // The tour ends with a first notification, even when nothing is urgent yet.
  useEffect(() => {
    const announce = () => {
      setShown(notices.find((n) => n.urgent)?.id ?? "ready");
      playSound("notify");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShown(null), 9000);
    };
    window.addEventListener(TOUR_DONE_EVENT, announce);
    return () => window.removeEventListener(TOUR_DONE_EVENT, announce);
  }, [notices]);

  const ready: Notice = { id: "ready", art: "wand", title: t("You’re all set!"), body: t("Pick a book and finish your first level today."), href: "/home", urgent: false };
  const notice = shown === "ready" ? ready : notices.find((n) => n.id === shown);
  if (!notice || paused) return null;
  return (
    <div role="status" className="fixed inset-x-3 top-16 z-50 flex animate-rise items-center gap-1 rounded-3xl bg-white p-1.5 shadow-[var(--shadow-lift)] sm:left-auto sm:right-5 sm:w-96 lg:top-5">
      <div className="min-w-0 flex-1">
        <NoticeLink notice={notice} onOpen={() => setShown(null)} />
      </div>
      <button type="button" onClick={() => setShown(null)} aria-label={t("Close")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/5">
        <IconClose size={18} />
      </button>
    </div>
  );
}
