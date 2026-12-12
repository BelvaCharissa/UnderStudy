"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

/**
 * Studdy, Understudy's mascot: a little book with a pencil antenna.
 * The poses were generated with Gemini (see README, "Design") and live in /public/studdy.
 * Every pose has its own CSS movement (globals.css), so Studdy is never a still picture.
 */
export type Pose =
  | "wave" | "run" | "jump" | "dance" | "hero" | "rocket" | "detective" | "juggle"
  | "trophy" | "think" | "dizzy" | "sleep" | "papers" | "stones" | "calendar" | "highlight";

/** Moods used by feedback and status screens, mapped to a pose. */
export type Mood = "happy" | "cheer" | "think" | "hmm" | "wave" | "sleep";

const MOOD_POSE: Record<Mood, Pose> = { happy: "wave", wave: "wave", cheer: "jump", think: "think", hmm: "dizzy", sleep: "sleep" };

const MOTION: Record<Pose, string> = {
  wave: "studdy-dance",
  run: "studdy-run",
  jump: "studdy-hop",
  dance: "studdy-dance",
  hero: "studdy-fly",
  rocket: "studdy-fly",
  detective: "studdy-sway",
  juggle: "studdy-hop",
  trophy: "studdy-hop",
  think: "studdy-sway",
  dizzy: "studdy-wobble",
  sleep: "studdy-breathe",
  papers: "studdy-run",
  stones: "studdy-hop",
  calendar: "studdy-sway",
  highlight: "studdy-sway",
};

function motionOff() {
  return document.documentElement.dataset.reduceMotion === "true" || matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Mascot({
  mood = "happy",
  pose,
  cycle,
  size = 120,
  className = "",
  title,
  priority = false,
}: {
  mood?: Mood;
  /** A specific pose. Overrides `mood`. */
  pose?: Pose;
  /** Poses to switch between every few seconds. Overrides `pose` and `mood`. */
  cycle?: Pose[];
  size?: number;
  className?: string;
  title?: string;
  priority?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [tapped, setTapped] = useState(false);
  const count = cycle?.length ?? 0;

  useEffect(() => {
    if (count < 2 || motionOff()) return;
    const t = setInterval(() => setStep((s) => s + 1), 2800);
    return () => clearInterval(t);
  }, [count]);

  const current = cycle?.length ? cycle[step % cycle.length] : (pose ?? MOOD_POSE[mood]);

  return (
    <span className={`relative inline-block shrink-0 select-none ${className}`} style={{ width: size, height: size }} aria-hidden={title ? undefined : true} onPointerDown={() => setTapped(true)}>
      <span
        className={`studdy h-full w-full ${tapped ? "studdy-tap" : MOTION[current]}`}
        onAnimationEnd={() => setTapped(false)}
      >
        <Image src={`/studdy/${current}.webp`} alt={title ?? ""} fill sizes={`${size}px`} quality={90} priority={priority} draggable={false} className="object-contain" />
      </span>
    </span>
  );
}
