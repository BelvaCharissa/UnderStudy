"use client";

import Image from "next/image";
import Link from "next/link";
import { LanguagePicker } from "@/components/shell";
import { Logo } from "@/components/logo";
import { Mascot, type Pose } from "@/components/mascot";
import { buttonClass } from "@/components/button-class";
import { useT } from "@/lib/i18n";

const FEATURES: { pose: Pose; blob: string; title: string; body: string; points: string[] }[] = [
  {
    pose: "papers",
    blob: "bg-[#ffd9a8]",
    title: "Bring the notes you actually study from",
    body: "Understudy reads your material and splits it into topics in seconds.",
    points: ["PDF slides and handouts", "Photos of handwritten notes", "Pasted text or a web page"],
  },
  {
    pose: "wave",
    blob: "bg-[#b9c8ff]",
    title: "Studdy calls you for a spoken exam",
    body: "Pick up and explain the topic out loud. Studdy listens, reacts to what you said and asks about exactly what you missed.",
    points: ["Hands-free, like a real phone call", "Every follow-up question comes from your last answer", "Hang up and get a report with proof from your notes"],
  },
  {
    pose: "highlight",
    blob: "bg-[#c9f0d3]",
    title: "Feedback that shows you the exact line",
    body: "Answer in your own words. Every mark comes with a quote from your material, so you can check it yourself.",
    points: ["Why and what-if questions, not recall", "Quotes checked against the page", "Says so when something isn’t covered"],
  },
  {
    pose: "dizzy",
    blob: "bg-[#bfe6ff]",
    title: "Teach Studdy, and catch the mistake",
    body: "Studdy explains your material and gets one thing wrong. Find it, then teach the right version in your own words.",
    points: ["You can’t spot it by memorising", "Every fix is proved by your own pages", "Learn to check what an AI tells you"],
  },
  {
    pose: "stones",
    blob: "bg-[#d9ccff]",
    title: "Climb level by level",
    body: "Each material becomes a map you climb from the meadow up to the castle in the stars.",
    points: ["Short levels of four questions", "Weak topics return after 1, 3 and 7 days", "XP, streaks and badges"],
  },
  {
    pose: "calendar",
    blob: "bg-[#ffc9d4]",
    title: "Know what to study today",
    body: "Set your exam date. Understudy counts down and plans which topics to study each day.",
    points: ["Day-by-day study plan", "Reminders for your own calendar", "Listen mode when you are tired of reading"],
  },
];

const STEPS: { pose: Pose; title: string; body: string }[] = [
  { pose: "juggle", title: "Add material", body: "Your notes, or one of the ready-made books." },
  { pose: "think", title: "Answer", body: "Four questions per level, typed or spoken." },
  { pose: "detective", title: "See the proof", body: "A score, what was missing, and the quote." },
  { pose: "trophy", title: "Beat weak topics", body: "They come back until they are strong." },
];

export default function Landing() {
  const t = useT();
  return (
    <div className="overflow-x-clip bg-white">
      <header className="fixed inset-x-0 top-0 z-40 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <Logo size={38} />
          <nav className="flex items-center gap-1 sm:gap-2" aria-label={t("Main")}>
            <a href="#features" className="hidden px-3 py-2 font-bold text-ink-soft transition hover:text-ink sm:block">
              {t("Features")}
            </a>
            <a href="#how" className="hidden px-3 py-2 font-bold text-ink-soft transition hover:text-ink sm:block">
              {t("How it works")}
            </a>
            <LanguagePicker compact />
            <Link href="/login" className={buttonClass("brand", "sm")}>
              {t("Log in")}
            </Link>
          </nav>
        </div>
      </header>

      {/* hero: Studdy flies over the meadow */}
      <section className="relative isolate flex min-h-[46rem] flex-col items-center overflow-hidden bg-[#d3eefc] px-5 pt-28 text-center sm:min-h-[min(60rem,100svh)] sm:pt-32">
        <Image src="/scenes/meadow.webp" alt="" fill priority sizes="100vw" className="-z-10 object-cover object-bottom" />
        <h1 className="max-w-3xl font-display text-[2.75rem] leading-[1.04] tracking-[-0.035em] sm:text-6xl lg:text-7xl">{t("Understand your notes, not just memorise them")}</h1>
        <p className="mt-4 max-w-xl text-[1.0625rem] text-ink-soft sm:text-xl">{t("Turn your own slides and notes into a tutor that asks, marks with proof, and brings back what you find hard.")}</p>
        <div className="mt-7 flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
          <Link href="/login?mode=signup" className={buttonClass("brand", "lg")}>
            {t("Start learning free")}
          </Link>
          <Link href="/login" className={buttonClass("white", "lg")}>
            {t("Try without an account")}
          </Link>
        </div>
        <div className="pointer-events-none relative mt-auto flex w-full max-w-5xl items-end justify-center pb-6 sm:pb-10">
          <Mascot pose="juggle" size={190} className="pointer-events-auto hidden md:inline-block" />
          <Mascot cycle={["rocket", "hero"]} size={330} priority className="pointer-events-auto mx-4 max-sm:h-64! max-sm:w-64!" title={t("Studdy the book mascot flying over a meadow of giant books")} />
          <Mascot pose="dance" size={190} className="pointer-events-auto hidden md:inline-block" />
        </div>
      </section>

      {/* features: no cards, just big pictures on colour blobs */}
      <section id="features" className="scroll-mt-16 bg-linear-to-b from-[#eaf7dc] via-[#fff8e6] to-[#d3eefc]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <h2 className="mx-auto max-w-2xl text-center font-display text-4xl leading-tight tracking-[-0.03em] sm:text-5xl">{t("Everything you need before an exam")}</h2>
        <div className="mt-12 flex flex-col gap-16 sm:mt-16 sm:gap-24">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-16">
              <div className={`relative flex justify-center ${i % 2 ? "md:order-2" : ""}`}>
                <span aria-hidden="true" className={`absolute inset-0 m-auto h-64 w-72 sm:h-80 sm:w-96 ${f.blob} ${i % 2 ? "rounded-[58%_42%_38%_62%/48%_60%_40%_52%]" : "rounded-[42%_58%_60%_40%/58%_42%_58%_42%]"}`} />
                <Mascot pose={f.pose} size={320} className="max-sm:h-64! max-sm:w-64!" />
              </div>
              <div>
                <h3 className="font-display text-3xl leading-tight tracking-[-0.025em] sm:text-4xl">{t(f.title)}</h3>
                <p className="mt-3 text-lg text-ink-soft">{t(f.body)}</p>
                <ul className="mt-5 flex flex-col gap-3">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-center gap-3 text-[1.0625rem] font-bold">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-leaf-deep text-sm text-white">✓</span>
                      {t(p)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
        </div>
      </section>

      {/* how it works and the last call share one sunny scene, so the page ends where it began */}
      <section id="how" className="relative isolate scroll-mt-16 overflow-hidden bg-linear-to-b from-[#d3eefc] via-[#c9e9f8] to-[#c5e8f8] px-5 pt-16 sm:px-8 sm:pt-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center font-display text-4xl leading-tight tracking-[-0.03em] sm:text-5xl">{t("How it works")}</h2>
          <ol className="relative mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:mt-14 lg:grid-cols-4">
            <svg viewBox="0 0 1000 120" preserveAspectRatio="none" className="absolute inset-x-[12%] top-10 -z-10 hidden h-32 w-[76%] lg:block" aria-hidden="true">
              <path d="M0 60 C 110 -20, 220 -20, 333 60 S 555 140, 667 60 S 890 -20, 1000 60" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <path d="M0 60 C 110 -20, 220 -20, 333 60 S 555 140, 667 60 S 890 -20, 1000 60" fill="none" stroke="var(--color-orange)" strokeWidth="4" strokeDasharray="2 14" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col items-center text-center">
                <Mascot pose={s.pose} size={190} className="max-sm:h-36! max-sm:w-36!" />
                <span className="mt-2 flex h-10 w-10 items-center justify-center rounded-full border-4 border-white bg-brand t-head text-white">{i + 1}</span>
                <h3 className="t-title mt-2">{t(s.title)}</h3>
                <p className="mt-1 max-w-56 text-ink-soft">{t(s.body)}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="relative isolate -mx-5 mt-14 flex min-h-[40rem] flex-col items-center justify-center px-5 pb-44 pt-10 text-center sm:-mx-8 sm:min-h-[min(56rem,56vw)] sm:items-start sm:pb-[14vw] sm:pl-[10vw] sm:text-left">
          <Image src="/scenes/castle.webp" alt="" fill sizes="100vw" quality={90} className="-z-10 object-cover object-[78%_100%] sm:object-bottom" />
          <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-32 bg-linear-to-b from-[#c5e8f8] to-transparent" />
          <Mascot cycle={["wave", "jump"]} size={200} />
          <h2 className="mt-3 max-w-md font-display text-4xl leading-tight tracking-[-0.03em] max-sm:rounded-3xl max-sm:bg-white/85 max-sm:px-5 max-sm:py-2 sm:text-5xl">{t("Your desk is ready")}</h2>
          <p className="mt-3 max-w-sm text-lg max-sm:rounded-3xl max-sm:bg-white/85 max-sm:px-5 max-sm:py-3">{t("Start on your laptop, carry on from your phone. In English, Hindi or Bahasa Indonesia.")}</p>
          <Link href="/login?mode=signup" className={buttonClass("brand", "lg", "mt-6")}>
            {t("Start learning free")}
          </Link>
        </div>
      </section>

      <footer className="bg-[#dff0c4]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-center text-ink-soft sm:flex-row sm:px-8">
        <Logo size={32} />
        <span className="t-foot">{t("Made for the Edvinci AI Hackathon 2026, AI for learning")}</span>
        </div>
      </footer>
    </div>
  );
}
