"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { loadStore, resetStore, useStore, updateSettings, type Account } from "@/lib/store";
import { useStats } from "@/lib/hooks";
import { LANGUAGES } from "@/lib/languages";
import { supabaseConfigured } from "@/lib/supabase/env";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Art } from "./art";
import { IconLanguage, IconLogout, IconPhone } from "./icons";
import { Logo } from "./logo";
import { Mascot } from "./mascot";
import { Scene } from "./scene";
import { cx } from "./ui";
import { setUiLanguage, useT } from "@/lib/i18n";
import { BookTranslator } from "./book-translator";
import { NotificationBell, NotificationToast } from "./notifications";
import { Tour } from "./tour";

const PUBLIC = ["/", "/login"];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (PUBLIC.includes(path)) return <>{children}</>;
  return <AccountGate>{children}</AccountGate>;
}

/* ------------------------------------------------------------ account */

function accountFrom(user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> }): Account {
  const meta = user.user_metadata ?? {};
  const email = user.email ?? "";
  const guest = meta.guest === true || email.endsWith("@guest.understudy.app");
  return {
    id: user.id,
    email: guest ? "" : email,
    name: typeof meta.name === "string" && meta.name ? meta.name : guest ? "" : email.split("@")[0],
    isGuest: guest,
  };
}

export async function signOut() {
  if (supabaseConfigured) await supabaseBrowser().auth.signOut();
  resetStore();
}

function AccountGate({ children }: { children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.profile.onboarded);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!supabaseConfigured) {
        // Accounts not configured (local development): keep progress in this browser only.
        await loadStore({ id: "local", name: "", email: "", isGuest: true });
      } else {
        const { data } = await supabaseBrowser().auth.getUser();
        if (!data.user) {
          router.replace(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
          return;
        }
        await loadStore(accountFrom(data.user));
      }
      if (!cancelled) setChecked(true);
    })();
    const sub = supabaseConfigured
      ? supabaseBrowser().auth.onAuthStateChange((event) => {
          if (event === "SIGNED_OUT") {
            resetStore();
            router.replace("/");
          }
        }).data.subscription
      : null;
    return () => {
      cancelled = true;
      sub?.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (!ready || !checked) return;
    if (!onboarded && path !== "/onboarding") router.replace("/onboarding");
  }, [ready, checked, onboarded, path, router]);

  if (!ready || !checked || (!onboarded && path !== "/onboarding")) return <Loading label={t("Opening your study space")} full />;
  return <Chrome>{children}</Chrome>;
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

/* ------------------------------------------------------------- chrome */

function useNav() {
  const t = useT();
  const lastMaterial = useStore((s) => s.profile.lastMaterialId ?? s.materials[0]?.id);
  return [
    { key: "home", href: "/home", label: t("Home"), art: "home" as const, match: ["/home"] },
    { key: "learn", href: lastMaterial ? `/material?id=${lastMaterial}` : "/add", label: t("Learn"), art: "map" as const, match: ["/material", "/ask", "/listen", "/teach"] },
    { key: "add", href: "/add", label: t("Add"), art: "add" as const, match: ["/add"] },
    { key: "plan", href: "/plan", label: t("Plan"), art: "calendar" as const, match: ["/plan"] },
    { key: "settings", href: "/settings", label: t("Settings"), art: "gear" as const, match: ["/settings"] },
  ];
}

function Chrome({ children }: { children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const router = useRouter();
  const nav = useNav();
  const account = useStore((s) => s.account);
  const name = useStore((s) => s.profile.name);
  const focus = path.startsWith("/practice") || path === "/onboarding";
  const [touring, setTouring] = useState(true);
  const isActive = (m: string[]) => m.some((x) => path.startsWith(x));

  return (
    <>
      <SettingsEffect />
      <BookTranslator />
      {path !== "/onboarding" && <Tour onOpenChange={setTouring} />}
      <NotificationToast paused={touring || focus || path === "/call"} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-bold">
        {t("Skip to content")}
      </a>
      <Scene name={path === "/material" || path === "/teach" ? "sky" : focus || path === "/call" || path.startsWith("/listen") ? "room" : "meadow"} />
      <div className="flex min-h-dvh">
        {!focus && (
          <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-white/45 px-4 py-6 backdrop-blur-md lg:flex">
            <div className="mb-8 flex items-center justify-between gap-1">
              <Logo href="/home" size={36} />
              <NotificationBell />
            </div>
            <nav aria-label={t("Main")} className="flex flex-col gap-1.5">
              <Link
                href="/call"
                data-tour="nav-call"
                aria-current={path === "/call" ? "page" : undefined}
                className="call-sky group t-head order-2 my-1.5 flex min-h-14 items-center gap-3 rounded-2xl px-2.5 text-white shadow-[var(--shadow-lift)] transition hover:-translate-y-0.5 active:scale-[0.97]"
              >
                <CallIcon />
                {t("Studdy calls")}
              </Link>
              {nav.map((n, i) => (
                <Link
                  key={n.key}
                  href={n.href}
                  data-tour={`nav-${n.key}`}
                  aria-current={isActive(n.match) ? "page" : undefined}
                  style={{ order: i < 2 ? 1 : 3 }}
                  className={cx(
                    "group t-head flex min-h-13 items-center gap-3 rounded-2xl px-2.5 transition active:scale-[0.97]",
                    isActive(n.match) ? "bg-white text-brand-deep shadow-[var(--shadow-soft)]" : "text-ink hover:bg-white/60",
                  )}
                >
                  <Art name={n.art} size={38} className="transition duration-200 group-hover:-rotate-6 group-hover:scale-115" />
                  {n.href === "/add" ? t("Add material") : n.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto flex items-center gap-3 rounded-2xl bg-white/60 p-2">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand t-head text-white">{(name || "G").slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="t-head truncate">{name || t("Guest")}</p>
                <p className="truncate text-xs text-ink-soft">{account?.isGuest ? t("Guest account") : account?.email}</p>
              </div>
              <button
                onClick={async () => {
                  await signOut();
                  router.replace("/");
                }}
                aria-label={t("Log out")}
                title={t("Log out")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/5 hover:text-ink active:scale-90"
              >
                <IconLogout size={20} />
              </button>
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {!focus && (
            <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-white/55 px-5 backdrop-blur-md lg:hidden">
              <Logo href="/home" size={34} className="[&>img:last-child]:max-[400px]:hidden" />
              <div className="flex items-center gap-2">
                <StatChips />
                <NotificationBell />
              </div>
            </header>
          )}
          <main id="main" className={cx("flex-1", !focus && "pb-28 lg:pb-0")}>
            {children}
          </main>
        </div>
      </div>

      {!focus && (
        <nav aria-label={t("Main")} className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-full bg-white/70 px-2 shadow-[var(--shadow-lift)] backdrop-blur-md lg:hidden">
          <div className="flex h-16 items-center justify-between">
            <Link href="/call" data-tour="nav-call" className="order-2 flex h-14 flex-1 flex-col items-center justify-end gap-0.5 pb-1 text-[0.6875rem] font-bold text-brand-deep transition active:scale-90">
              <CallIcon className="-mt-7 h-13! w-13! ring-4 ring-white" />
              {t("Call")}
            </Link>
            {nav.map((n, i) => (
              <Link
                key={n.key}
                href={n.href}
                data-tour={`nav-${n.key}`}
                aria-current={isActive(n.match) ? "page" : undefined}
                style={{ order: i < 2 ? 1 : 3 }}
                className={cx("flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-bold transition active:scale-90", isActive(n.match) ? "text-brand-deep" : "text-ink-soft")}
              >
                <Art name={n.art} size={34} className={cx("transition duration-200", isActive(n.match) ? "-translate-y-1 scale-120" : "opacity-85")} />
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}

/** The green phone that opens "Studdy calls". */
function CallIcon({ className = "" }: { className?: string }) {
  return (
    <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-leaf-deep text-white shadow-[var(--shadow-soft)]", className)}>
      <IconPhone size={22} className="animate-wiggle" />
    </span>
  );
}

export function StatChips({ className = "" }: { className?: string }) {
  const t = useT();
  const s = useStats();
  return (
    <div className={cx("flex items-center gap-1.5", className)}>
      <span
        className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-display text-sm font-bold", s.activeToday ? "bg-orange-soft text-orange-deep" : "bg-ink/5 text-ink-soft")}
        title={t("{0}-day streak", s.streakDays)}
      >
        <Art name="flame" size={18} className={s.activeToday ? undefined : "grayscale"} /> {s.streakDays}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-sun-soft px-2.5 py-1 font-display text-sm font-bold text-ink" title={t("{0} XP in total", s.xp)}>
        <Art name="bolt" size={18} /> {s.xp}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-grape-soft px-2.5 py-1 font-display text-sm font-bold text-grape-deep" title={t("Level {0}", s.level)}>{t("Lv {0}", s.level)}</span>
    </div>
  );
}

/** `compact` shows just the icon on phones, where the header has little room. */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const ready = useStore((s) => s.ready);
  return (
    <label className={cx("relative inline-flex items-center", compact ? "" : "w-full")}>
      <span className="sr-only">{t("Language")}</span>
      <IconLanguage size={18} className="pointer-events-none absolute left-3 text-ink-soft" />
      <select
        value={t.language}
        onChange={(e) => (ready ? updateSettings({ language: e.target.value }) : setUiLanguage(e.target.value))}
        className={cx(
          "field h-11 appearance-none pl-9 pr-9 font-bold text-ink",
          compact ? "w-32 truncate text-sm max-sm:w-11 max-sm:px-0 max-sm:text-transparent" : "w-full",
        )}
        title={t("Language")}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="text-ink">
            {l.native}
          </option>
        ))}
      </select>
      <svg width="14" height="14" viewBox="0 0 24 24" className={cx("pointer-events-none absolute right-3 text-ink-soft", compact && "max-sm:hidden")} aria-hidden="true">
        <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    </label>
  );
}

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="t-large">{title}</h1>
        {subtitle && <p className="mt-1 max-w-xl text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Loading({ label, full = false }: { label?: string; full?: boolean }) {
  const t = useT();
  return (
    <div className={cx("flex flex-col items-center justify-center gap-3", full ? "min-h-dvh" : "min-h-[60dvh]")} role="status">
      <Mascot pose="run" size={132} />
      <p className="t-head rounded-full bg-white/85 px-4 py-2 text-ink">{label ?? t("Loading")}…</p>
    </div>
  );
}
