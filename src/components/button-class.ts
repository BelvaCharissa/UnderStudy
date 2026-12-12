/** Plain helpers (no "use client"), so server components can style links as buttons. */

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/* ---------------------------------------------------------------- buttons */

export type Tone = "brand" | "orange" | "sun" | "leaf" | "sky" | "grape" | "white" | "ghost" | "cherry";

const TONE: Record<Tone, string> = {
  brand: "bg-brand text-white shadow-[0_6px_16px_rgb(91_61_245/0.32)] hover:bg-brand-deep",
  orange: "bg-orange text-ink shadow-[0_6px_16px_rgb(255_138_31/0.35)] hover:brightness-105",
  sun: "bg-sun text-ink shadow-[0_6px_16px_rgb(224_168_0/0.35)] hover:brightness-105",
  leaf: "bg-leaf-deep text-white shadow-[0_6px_16px_rgb(29_127_59/0.3)] hover:brightness-110",
  sky: "bg-sky-deep text-white shadow-[0_6px_16px_rgb(11_111_184/0.3)] hover:brightness-110",
  grape: "bg-grape-deep text-white shadow-[0_6px_16px_rgb(106_63_208/0.3)] hover:brightness-110",
  cherry: "bg-cherry-deep text-white shadow-[0_6px_16px_rgb(200_30_58/0.3)] hover:brightness-110",
  white: "bg-white text-brand shadow-[var(--shadow-soft)] hover:bg-brand-soft",
  ghost: "bg-transparent text-ink hover:bg-ink/5",
};

export const SIZE = {
  sm: "min-h-10 px-4 text-[0.9375rem] rounded-full gap-1.5",
  md: "min-h-12 px-5 text-base rounded-full gap-2",
  lg: "min-h-14 px-7 text-[1.0625rem] rounded-full gap-2.5",
};

export function buttonClass(tone: Tone = "brand", size: keyof typeof SIZE = "md", extra = "") {
  return cx(
    "inline-flex select-none items-center justify-center text-center font-display font-extrabold leading-tight transition",
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
    TONE[tone],
    SIZE[size],
    extra,
  );
}
