import Image from "next/image";
import Link from "next/link";
import { HeroArt, Mascot } from "@/components/mascot";
import { buttonClass } from "@/components/button-class";

const FEATURES = [
  {
    img: "/mascot/feature-upload.webp",
    tint: "bg-sky-soft",
    eyebrow: "Your material",
    title: "Bring the notes you actually study from",
    body: "Upload lecture slides as a PDF, snap a photo of handwritten notes, paste text or drop in a web link. Understudy reads it and splits it into topics in seconds.",
    points: ["PDF, photo, text or web page", "Scanned pages read with AI", "Topics ready in seconds"],
  },
  {
    img: "/mascot/feature-quote.webp",
    tint: "bg-leaf-soft",
    eyebrow: "Honest marking",
    title: "Feedback that shows you the exact line",
    body: "Answer why and what-if questions in your own words. Every point in your feedback comes with a quote from your material and its page, so you can check it yourself.",
    points: ["Understanding questions, not recall", "Quotes checked against the source", "Says so when something isn't covered"],
  },
  {
    img: "/mascot/feature-path.webp",
    tint: "bg-orange-soft",
    eyebrow: "Learning path",
    title: "A path that adapts to what you know",
    body: "Each material becomes a path of short lessons. Weak topics come back sooner, strong ones get harder questions, and you earn XP, levels and streaks along the way.",
    points: ["Short lessons, one topic at a time", "Weak topics return in 1, 3 and 7 days", "XP, levels, streaks and badges"],
  },
  {
    img: "/mascot/feature-calendar.webp",
    tint: "bg-grape-soft",
    eyebrow: "Exam ready",
    title: "Set your exam date and get a plan",
    body: "Tell Understudy when your exam is. It counts down, plans which topics to study each day and adds reminders to your phone's calendar.",
    points: ["Countdown on your home screen", "Day-by-day study plan", "Calendar reminders you can download"],
  },
];

export default function Landing() {
  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b-2 border-line bg-cream/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <Mascot size={38} priority />
            <span className="font-display text-2xl font-bold">Understudy</span>
          </Link>
          <nav className="flex items-center gap-2">
            <a href="#features" className="hidden rounded-xl px-3 py-2 font-bold text-ink-soft hover:text-ink sm:block">
              Features
            </a>
            <a href="#how" className="hidden rounded-xl px-3 py-2 font-bold text-ink-soft hover:text-ink sm:block">
              How it works
            </a>
            <Link href="/login" className={buttonClass("white", "sm")}>
              Log in
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-6 px-4 pb-10 pt-8 sm:px-6 md:grid-cols-2 md:gap-10 md:pt-14">
        <div className="order-2 md:order-1">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-bold text-orange-deep shadow-[var(--shadow-soft)]">
            AI tutor for your own material
          </p>
          <h1 className="font-display text-[2.4rem] font-bold leading-[1.05] sm:text-5xl lg:text-6xl">
            Understand your notes, <span className="text-orange-deep">not just</span> memorise them.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-soft">
            Understudy turns your slides and notes into a learning path of short lessons. It asks questions that test real understanding, marks your answers with quotes from your material, and keeps bringing back what you find hard.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/login?mode=signup" className={buttonClass("orange", "lg", "sm:px-9")}>
              Try it now
            </Link>
            <Link href="/login" className={buttonClass("white", "lg")}>
              I already have an account
            </Link>
          </div>
          <p className="mt-3 text-sm text-ink-soft">Free. Works on your phone and laptop. English or Bahasa Indonesia.</p>
        </div>
        <div className="order-1 md:order-2">
          <HeroArt className="mx-auto w-full max-w-[26rem] md:max-w-none" />
        </div>
      </section>

      <section className="border-y-2 border-line bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {[
            ["5", "question types: why, what if, explain, spot the mistake, apply"],
            ["1 · 3 · 7", "days until a weak topic comes back"],
            ["Every", "feedback point linked to a page"],
            ["2", "languages for questions and feedback"],
          ].map(([n, t]) => (
            <div key={t} className="bg-white px-4 py-5 text-center">
              <p className="font-display text-3xl font-bold text-orange-deep">{n}</p>
              <p className="mt-1 text-sm text-ink-soft">{t}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 md:py-16">
        <h2 className="text-center font-display text-3xl font-bold sm:text-4xl">Everything you need before an exam</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-ink-soft">One place to read, practise and check your understanding, built around the material your teacher gave you.</p>
        <div className="mt-10 flex flex-col gap-8 md:gap-12">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="grid grid-cols-1 items-center gap-5 md:grid-cols-2 md:gap-12">
              <div className={`${i % 2 ? "md:order-2" : ""} flex items-center justify-center rounded-[2rem] ${f.tint} p-6`}>
                <Image src={f.img} alt="" width={420} height={420} className="h-56 w-auto object-contain sm:h-72" />
              </div>
              <div className={i % 2 ? "md:order-1" : ""}>
                <p className="font-display text-sm font-bold uppercase tracking-widest text-orange-deep">{f.eyebrow}</p>
                <h3 className="mt-1 font-display text-2xl font-bold sm:text-3xl">{f.title}</h3>
                <p className="mt-3 text-ink-soft">{f.body}</p>
                <ul className="mt-4 grid grid-cols-1 gap-2">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-center gap-2 font-semibold">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-leaf text-xs text-ink">✓</span>
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="scroll-mt-20 bg-paper py-12 md:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center font-display text-3xl font-bold sm:text-4xl">How it works</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Sign up", "Tell us your name and when your exams are.", "bg-sky"],
              ["Add material", "Pick starter materials or add your own notes.", "bg-sun"],
              ["Follow the path", "Short lessons of four questions, marked in seconds.", "bg-leaf"],
              ["Fix weak spots", "Weak topics come back until they are strong.", "bg-bubblegum"],
            ].map(([t, d, c], i) => (
              <div key={t} className="rounded-3xl bg-white p-5 shadow-[var(--shadow-soft)]">
                <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${c} font-display text-lg font-bold text-ink`}>{i + 1}</span>
                <h3 className="mt-3 font-display text-xl font-bold">{t}</h3>
                <p className="mt-1 text-ink-soft">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <div className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-[2rem] bg-orange p-6 sm:p-10 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="font-display text-3xl font-bold text-ink sm:text-4xl">Learn anytime, anywhere.</h2>
            <p className="mt-2 max-w-xl text-ink/80">Your path, XP and exam plan are saved to your account, so you can start on your laptop and carry on from your phone on the bus.</p>
            <Link href="/login?mode=signup" className={buttonClass("white", "lg", "mt-5")}>
              Start learning — it’s free
            </Link>
          </div>
          <Mascot mood="cheer" size={200} className="mx-auto" />
        </div>
      </section>

      <footer className="border-t-2 border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-ink-soft sm:flex-row sm:px-6">
          <span className="flex items-center gap-2 font-display font-bold text-ink">
            <Mascot size={26} /> Understudy
          </span>
          <span>Made for the Edvinci AI Hackathon 2026 · AI for learning</span>
        </div>
      </footer>
    </div>
  );
}
