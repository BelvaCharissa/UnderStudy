import Image from "next/image";

/**
 * Illustrated backdrop that stays put while the page scrolls over it.
 * meadow: home, add, plan, ask, settings. room: log in, onboarding, practice, listen.
 */
export function Scene({ name }: { name: "meadow" | "room" }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none fixed inset-0 -z-10 ${name === "meadow" ? "bg-[#d3eefc]" : "bg-[#fcd0ac]"}`}>
      <Image src={`/scenes/${name}.webp`} alt="" fill priority quality={90} sizes="100vw" className="object-cover object-bottom" />
    </div>
  );
}
