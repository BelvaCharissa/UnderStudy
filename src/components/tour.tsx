"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { updateProfile, useStore } from "@/lib/store";
import { Mascot, type Pose } from "./mascot";
import { Button } from "./ui";

/** `target` is the data-tour value of the element to light up. */
const STEPS: { target?: string; pose: Pose; title: string; body: string }[] = [
  { pose: "wave", title: "Welcome to Understudy!", body: "Let me show you around. It takes less than a minute." },
  { target: "start", pose: "run", title: "Start here", body: "This button always takes you to the next thing to study. You read or listen first, then practise." },
  { target: "shelf", pose: "papers", title: "Your bookshelf", body: "Every material is a book. Tap one to open it, or tap a ready-made book to add it." },
  { target: "nav-add", pose: "highlight", title: "Add your own material", body: "A PDF, a photo of your notes, text or a web page. Studdy turns it into topics for you." },
  { target: "nav-learn", pose: "stones", title: "Climb the map", body: "Each topic is a level. Start at the bottom and work your way up. Teach Studdy is here too: find the one thing Studdy gets wrong." },
  { target: "nav-call", pose: "dance", title: "Studdy calls", body: "Pick up for a spoken exam. Studdy listens and asks about exactly what you missed." },
  { target: "nav-plan", pose: "calendar", title: "Plan for your exam", body: "Add an exam date and see what to study each day." },
  { target: "bell", pose: "detective", title: "Never miss a review", body: "The bell rings when an exam is close or a topic needs work again." },
  { target: "nav-settings", pose: "trophy", title: "Make it yours", body: "Change the language, sounds and text size here. You can also replay this tour." },
];

const OPEN_EVENT = "understudy-tour";
/** Sent when the tour is finished or skipped, so the first notification can follow right away. */
export const TOUR_DONE_EVENT = "understudy-tour-done";
export const replayTour = () => window.dispatchEvent(new Event(OPEN_EVENT));

/** The same item exists in the sidebar and in the phone tab bar, so pick the one on screen. */
const findTarget = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((el) => el.getBoundingClientRect().width > 0);

/** Step-by-step introduction: a card in the middle, and the part it talks about lit up and zoomed in. Opens once for new learners. */
export function Tour({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const t = useT();
  const path = usePathname();
  const router = useRouter();
  const done = useStore((s) => s.profile.tourDone);
  const [step, setStep] = useState<number | null>(null);
  const [spot, setSpot] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const open = step !== null && path === "/home";

  useEffect(() => onOpenChange(open || (!done && path === "/home")), [open, done, path, onOpenChange]);

  useEffect(() => {
    if (done || path !== "/home") return;
    const timer = setTimeout(() => setStep(0), 700);
    return () => clearTimeout(timer);
  }, [done, path]);

  useEffect(() => {
    const start = () => {
      router.push("/home");
      setStep(0);
    };
    window.addEventListener(OPEN_EVENT, start);
    return () => window.removeEventListener(OPEN_EVENT, start);
  }, [router]);

  const close = useCallback(() => {
    setStep(null);
    window.dispatchEvent(new Event(TOUR_DONE_EVENT));
    updateProfile({ tourDone: true });
  }, []);

  // Light up the element this step is about, and follow it while the page scrolls or resizes.
  useEffect(() => {
    if (!open) return;
    card.current?.focus();
    const name = STEPS[step].target;
    const el = name ? findTarget(name) : undefined;
    // Page sections move up so the card in the middle doesn't cover them; the navigation is always on screen.
    if (el?.closest("main")) el.scrollIntoView({ block: "start", behavior: "instant" });
    el?.classList.add("tour-zoom");
    let frame = 0;
    const follow = () => {
      const r = el?.getBoundingClientRect();
      setSpot((old) => {
        if (!r) return null;
        const next = { left: r.left - 8, top: r.top - 8, width: r.width + 16, height: r.height + 16 };
        return old && Math.abs(old.left - next.left) + Math.abs(old.top - next.top) + Math.abs(old.width - next.width) + Math.abs(old.height - next.height) < 1 ? old : next;
      });
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      el?.classList.remove("tour-zoom");
    };
  }, [open, step]);

  if (!open) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[60]">
      {spot ? (
        <div aria-hidden="true" className="pointer-events-none absolute rounded-3xl outline-4 outline-sun transition-all duration-300" style={{ ...spot, boxShadow: "0 0 0 9999px rgb(20 22 60 / 0.62)" }} />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgb(20_22_60/0.62)]" />
      )}
      <div
        ref={card}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        onKeyDown={(e) => e.key === "Escape" && close()}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(27rem,calc(100vw-1.5rem))] rounded-[2rem] bg-white p-5 text-center shadow-[var(--shadow-lift)] outline-none sm:p-6"
      >
        <div key={step} className="flex animate-pop flex-col items-center">
          <Mascot pose={s.pose} size={128} priority className="max-sm:h-24! max-sm:w-24!" />
          <h2 id="tour-title" className="t-title mt-2">
            {t(s.title)}
          </h2>
          <p className="mt-1 text-balance text-ink-soft">{t(s.body)}</p>
        </div>
        <div className="mt-4 flex justify-center gap-1.5" aria-label={t("Step {0} of {1}", step + 1, STEPS.length)}>
          {STEPS.map((x, i) => (
            <span key={x.title} className={`h-2 rounded-full transition-all ${i === step ? "w-6 bg-brand" : i < step ? "w-2 bg-brand/50" : "w-2 bg-line"}`} />
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between gap-3">
          <button type="button" onClick={close} className={`min-h-11 rounded-full px-3 font-bold text-ink-soft transition hover:text-ink ${last ? "invisible" : ""}`}>
            {t("Skip")}
          </button>
          <span className="flex gap-2">
            {step > 0 && (
              <Button tone="white" onClick={() => setStep(step - 1)}>
                {t("Back")}
              </Button>
            )}
            <Button onClick={() => (last ? close() : setStep(step + 1))}>{last ? t("Start learning") : t("Next")}</Button>
          </span>
        </div>
      </div>
    </div>
  );
}
