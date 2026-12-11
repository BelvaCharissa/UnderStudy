import Image from "next/image";

/**
 * Studdy — Understudy's mascot, a little book with a pencil antenna.
 * Illustrations were generated in Figma (see README, "Design") and live in /public/mascot.
 */
export type Mood = "happy" | "cheer" | "think" | "hmm" | "wave" | "sleep";

const SRC: Record<Mood, string> = {
  happy: "/mascot/happy.webp",
  wave: "/mascot/happy.webp",
  cheer: "/mascot/cheer.webp",
  think: "/mascot/think.webp",
  hmm: "/mascot/hmm.webp",
  sleep: "/mascot/sleep.webp",
};

export function Mascot({
  mood = "happy",
  size = 120,
  className = "",
  title,
  priority = false,
}: {
  mood?: Mood;
  size?: number;
  className?: string;
  title?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={SRC[mood]}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      width={size}
      height={size}
      priority={priority}
      draggable={false}
      className={`select-none object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function HeroArt({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/mascot/hero.webp"
      alt="Studdy the book mascot standing on an open textbook, surrounded by a question bubble, a check mark, a star and a trophy"
      width={900}
      height={866}
      priority
      className={`h-auto w-full select-none ${className}`}
    />
  );
}
