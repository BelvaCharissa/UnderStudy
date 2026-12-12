"use client";

import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { TopicStatus } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/mastery";
import { IconAlert, IconCheckCircle, IconMinusCircle, IconTrend } from "./icons";

import { buttonClass, cx, SIZE, type Tone } from "./button-class";
import { useT } from "@/lib/i18n";

export { buttonClass, cx };

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: keyof typeof SIZE }
>(function Button({ tone = "brand", size = "md", className = "", ...rest }, ref) {
  return <button ref={ref} className={buttonClass(tone, size, className)} {...rest} />;
});

export function LinkButton({
  href,
  tone = "brand",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  tone?: Tone;
  size?: keyof typeof SIZE;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(tone, size, className)}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ cards */

export function Card({ className = "", children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx("card p-5", className)} {...rest}>
      {children}
    </div>
  );
}

/** Section heading that stays readable on top of the illustrated backdrop. */
export function SectionTitle({ id, children, action }: { id?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="t-title rounded-full bg-white/85 px-4 py-1.5 backdrop-blur">
        {children}
      </h2>
      {action}
    </div>
  );
}

/* ----------------------------------------------------------------- status */

const STATUS_STYLE: Record<TopicStatus, string> = {
  new: "bg-ink/6 text-ink-soft",
  weak: "bg-cherry-soft text-cherry-deep",
  learning: "bg-sky-soft text-sky-deep",
  strong: "bg-leaf-soft text-leaf-deep",
};

export function StatusChip({ status, className = "" }: { status: TopicStatus; className?: string }) {
  const t = useT();
  const Icon = { new: IconMinusCircle, weak: IconAlert, learning: IconTrend, strong: IconCheckCircle }[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.8rem] font-bold",
        STATUS_STYLE[status],
        className,
      )}
    >
      <Icon size={15} />
      {t(STATUS_LABEL[status])}
    </span>
  );
}

export function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.8rem] font-bold", className)}>
      {children}
    </span>
  );
}

/* --------------------------------------------------------------- controls */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className = "",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx(className, "flex w-full gap-1 overflow-x-auto rounded-2xl bg-ink/5 p-1 scrollbar-none")}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              "flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 text-[0.95rem] font-bold transition sm:px-3",
              active ? "bg-white text-ink shadow-[var(--shadow-soft)]" : "text-ink-soft hover:text-ink",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block font-bold">{label}</span>
        {description && <span className="block text-sm text-ink-soft">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative h-8 w-14 shrink-0 rounded-full transition",
          checked ? "bg-leaf" : "bg-ink/15",
        )}
      >
        <span
          className={cx(
            "absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-6",
          )}
        />
      </button>
    </label>
  );
}

/* ------------------------------------------------------------------ score */

export function ScoreRing({ score, size = 112 }: { score: number; size?: number }) {
  const t = useT();
  const r = 44;
  const c = 2 * Math.PI * r;
  const color = score >= 80 ? "var(--color-leaf)" : score >= 50 ? "var(--color-sky)" : "var(--color-cherry)";
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={t("Score {0} out of 100", score)}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="-rotate-90">
        <circle cx="50" cy="50" r={r} stroke="var(--color-line)" strokeWidth="10" fill="none" />
        <circle
          cx="50"
          cy="50"
          r={r}
          stroke={color}
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-bold leading-none">{score}</span>
        <span className="text-xs font-bold text-ink-soft">{t("of 100")}</span>
      </div>
    </div>
  );
}

export function ProgressBar({ value, tone = "orange", label }: { value: number; tone?: string; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-3 w-full overflow-hidden rounded-full bg-ink/8"
    >
      <div className={cx("h-full rounded-full transition-all duration-500", tone)} style={{ width: `${Math.max(3, value)}%` }} />
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={cx("inline-block h-5 w-5 animate-spin rounded-full border-[3px] border-current border-t-transparent", className)}
      aria-hidden="true"
    />
  );
}

export const CARD_BG: Record<string, string> = {
  orange: "bg-orange",
  sky: "bg-sky",
  leaf: "bg-leaf",
  grape: "bg-grape",
  bubblegum: "bg-bubblegum",
  sun: "bg-sun",
};
export const CARD_SOFT: Record<string, string> = {
  orange: "bg-orange-soft",
  sky: "bg-sky-soft",
  leaf: "bg-leaf-soft",
  grape: "bg-grape-soft",
  bubblegum: "bg-bubblegum-soft",
  sun: "bg-sun-soft",
};

export function kindLabel(kind: string) {
  return ({ pdf: "PDF", text: "Notes", web: "Web page", photo: "Photo", sample: "Sample PDF" } as Record<string, string>)[kind] ?? kind;
}
