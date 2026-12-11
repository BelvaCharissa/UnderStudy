/** Plain helpers (no "use client"), so server components can style links as buttons. */

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/* ---------------------------------------------------------------- buttons */

export type Tone = "orange" | "sun" | "leaf" | "sky" | "grape" | "white" | "ghost" | "cherry";

const TONE: Record<Tone, string> = {
  orange: "bg-orange text-white shadow-[0_4px_0_var(--color-orange-deep)] hover:brightness-105",
  sun: "bg-sun text-ink shadow-[0_4px_0_var(--color-sun-deep)] hover:brightness-105",
  leaf: "bg-leaf text-white shadow-[0_4px_0_var(--color-leaf-deep)] hover:brightness-105",
  sky: "bg-sky text-white shadow-[0_4px_0_var(--color-sky-deep)] hover:brightness-105",
  grape: "bg-grape-deep text-white shadow-[0_4px_0_#7d4aa0] hover:brightness-105",
  cherry: "bg-cherry text-white shadow-[0_4px_0_var(--color-cherry-deep)] hover:brightness-105",
  white: "border-2 border-line bg-white text-sky-deep shadow-[0_4px_0_var(--color-line)] hover:bg-paper",
  ghost: "bg-transparent text-ink hover:bg-ink/5",
};

export const SIZE = {
  sm: "h-10 px-4 text-[0.85rem] rounded-xl gap-1.5",
  md: "h-12 px-5 text-[0.95rem] rounded-2xl gap-2",
  lg: "h-[3.25rem] px-7 text-base rounded-2xl gap-2.5",
};

export function buttonClass(tone: Tone = "leaf", size: keyof typeof SIZE = "md", extra = "") {
  return cx(
    "inline-flex select-none items-center justify-center font-display font-extrabold uppercase tracking-[0.06em] transition",
    "active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-50",
    TONE[tone],
    SIZE[size],
    extra,
  );
}

