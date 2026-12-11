"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { loadStore, useStore, updateSettings } from "@/lib/store";
import { LANGUAGES } from "@/lib/languages";
import { IconChart, IconGear, IconHome, IconLanguage, IconPlus } from "./icons";
import { Mascot } from "./mascot";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Library", icon: IconHome },
  { href: "/add", label: "Add", icon: IconPlus, primary: true },
  { href: "/progress", label: "Progress", icon: IconChart },
  { href: "/settings", label: "Settings", icon: IconGear },
];

function useAiStatus() {
  const [ai, setAi] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((j) => setAi(!!j.ai))
      .catch(() => setAi(null));
  }, []);
  return ai;
}

/** Applies reading preferences to <html> so every screen follows them. */
function SettingsEffect() {
  const s = useStore((st) => st.settings);
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.dyslexia = String(s.dyslexia);
    el.dataset.reduceMotion = String(s.reduceMotion);
    el.style.setProperty("--text-scale", String(s.textScale));
  }, [s.dyslexia, s.reduceMotion, s.textScale]);
  return null;
}

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const language = useStore((s) => s.settings.language);
  return (
    <label className={cx("relative inline-flex items-center", compact ? "" : "w-full")}>
      <span className="sr-only">Language for questions and feedback</span>
      <IconLanguage size={18} className="pointer-events-none absolute left-3 text-ink-soft" />
      <select
        value={language}
        onChange={(e) => updateSettings({ language: e.target.value })}
        className={cx(
          "h-11 appearance-none rounded-2xl bg-white pl-9 pr-9 font-bold text-ink shadow-[var(--shadow-soft)] outline-none",
          compact ? "w-36 truncate text-sm" : "w-full",
        )}
        title="Language for questions and feedback"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native}
            {l.native !== l.name ? ` · ${l.name}` : ""}
          </option>
        ))}
      </select>
      <svg width="14" height="14" viewBox="0 0 24 24" className="pointer-events-none absolute right-3 text-ink-soft" aria-hidden="true">
        <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    </label>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.settings.onboarded);
  const ai = useAiStatus();

  useEffect(() => {
    loadStore();
  }, []);

  const focusMode = path.startsWith("/practice");
  const hideChrome = !ready || (!onboarded && path === "/");

  return (
    <>
      <SettingsEffect />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-bold">
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        {!hideChrome && !focusMode && (
          <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-2 border-r border-line bg-paper px-4 py-6 lg:flex">
            <Link href="/" className="mb-6 flex items-center gap-2 px-2">
              <Mascot size={40} mood="happy" />
              <span className="font-display text-2xl font-bold">Understudy</span>
            </Link>
            <nav aria-label="Main" className="flex flex-col gap-1">
              {NAV.map((n) => {
                const active = n.href === "/" ? path === "/" || path.startsWith("/material") || path.startsWith("/ask") : path.startsWith(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex h-12 items-center gap-3 rounded-2xl px-4 font-bold transition",
                      active ? "bg-orange-soft text-ink" : "text-ink-soft hover:bg-ink/5 hover:text-ink",
                    )}
                  >
                    <n.icon size={20} />
                    {n.label === "Add" ? "Add material" : n.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto space-y-3">
              <p className="px-1 text-xs font-bold text-ink-soft">Questions and feedback in</p>
              <LanguagePicker />
              {ai === false && (
                <p className="rounded-2xl bg-sun-soft p-3 text-xs font-semibold text-ink">
                  Demo mode: no AI key is configured, so results are simulated.
                </p>
              )}
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {!hideChrome && !focusMode && (
            <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-cream/90 px-4 py-3 backdrop-blur lg:hidden">
              <Link href="/" className="flex items-center gap-2">
                <Mascot size={34} />
                <span className="font-display text-xl font-bold">Understudy</span>
              </Link>
              <LanguagePicker compact />
            </header>
          )}
          {ai === false && !hideChrome && (
            <div className="bg-sun-soft px-4 py-2 text-center text-sm font-semibold lg:hidden">
              Demo mode: no AI key is configured, so results are simulated.
            </div>
          )}
          <main id="main" className={cx("flex-1", !hideChrome && !focusMode && "pb-28 lg:pb-10")}>
            {children}
          </main>
        </div>
      </div>

      {!hideChrome && !focusMode && (
        <nav
          aria-label="Main"
          className="fixed inset-x-3 bottom-3 z-40 flex items-end justify-around rounded-[28px] bg-white px-2 pb-2 pt-1 shadow-[var(--shadow-lift)] lg:hidden"
        >
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" || path.startsWith("/material") || path.startsWith("/ask") : path.startsWith(n.href);
            if (n.primary)
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-label="Add material"
                  className="-mt-7 flex h-16 w-16 items-center justify-center rounded-full border-4 border-cream bg-orange text-ink shadow-[0_4px_0_var(--color-orange-deep)]"
                >
                  <IconPlus size={28} />
                </Link>
              );
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-w-16 flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5 text-xs font-bold",
                  active ? "text-orange-deep" : "text-ink-soft",
                )}
              >
                <n.icon size={22} />
                {n.label}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3" role="status">
      <Mascot mood="think" size={96} className="animate-bob" />
      <p className="font-bold text-ink-soft">{label}…</p>
    </div>
  );
}
