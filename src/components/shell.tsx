"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { loadStore, resetStore, useStore, updateSettings, type Account } from "@/lib/store";
import { useStats } from "@/lib/hooks";
import { LANGUAGES } from "@/lib/languages";
import { supabaseConfigured } from "@/lib/supabase/env";
import { supabaseBrowser } from "@/lib/supabase/client";
import { IconBolt, IconCalendar, IconFlame, IconGear, IconHome, IconLanguage, IconLogout, IconMap, IconPlus } from "./icons";
import { Logo } from "./logo";
import { Mascot } from "./mascot";
import { Scene } from "./scene";
import { cx } from "./ui";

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

  if (!ready || !checked || (!onboarded && path !== "/onboarding")) return <Loading label="Opening your study space" full />;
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
  const lastMaterial = useStore((s) => s.profile.lastMaterialId ?? s.materials[0]?.id);
  return [
    { href: "/home", label: "Home", icon: IconHome, tile: "bg-orange", match: ["/home"] },
    { href: lastMaterial ? `/material?id=${lastMaterial}` : "/add", label: "Learn", icon: IconMap, tile: "bg-leaf-deep", match: ["/material", "/ask"] },
    { href: "/add", label: "Add", icon: IconPlus, tile: "bg-brand", primary: true, match: ["/add"] },
    { href: "/plan", label: "Plan", icon: IconCalendar, tile: "bg-cherry-deep", match: ["/plan"] },
    { href: "/settings", label: "Settings", icon: IconGear, tile: "bg-sky-deep", match: ["/settings"] },
  ];
}

function Chrome({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const nav = useNav();
  const account = useStore((s) => s.account);
  const name = useStore((s) => s.profile.name);
  const focus = path.startsWith("/practice") || path === "/onboarding";
  const isActive = (m: string[]) => m.some((x) => path.startsWith(x));

  return (
    <>
      <SettingsEffect />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-bold">
        Skip to content
      </a>
      <Scene name={focus || path.startsWith("/listen") ? "room" : "meadow"} />
      <div className="flex min-h-dvh">
        {!focus && (
          <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-white/85 px-4 py-6 backdrop-blur-xl lg:flex">
            <Logo href="/home" className="mb-8 px-2" />
            <nav aria-label="Main" className="flex flex-col gap-1.5">
              {nav.map((n) => (
                <Link
                  key={n.label}
                  href={n.href}
                  aria-current={isActive(n.match) ? "page" : undefined}
                  className={cx(
                    "group t-head flex min-h-13 items-center gap-3 rounded-2xl px-2.5 transition active:scale-[0.97]",
                    isActive(n.match) ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-ink/5 hover:text-ink",
                  )}
                >
                  <span className={cx("flex h-9 w-9 items-center justify-center rounded-[0.65rem] text-white transition group-hover:-rotate-6 group-hover:scale-110", n.tile)}>
                    <n.icon size={21} />
                  </span>
                  {n.label === "Add" ? "Add material" : n.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto flex items-center gap-3 px-2">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand t-head text-white">{(name || "G").slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="t-head truncate">{name || "Guest"}</p>
                <p className="truncate text-xs text-ink-soft">{account?.isGuest ? "Guest account" : account?.email}</p>
              </div>
              <button
                onClick={async () => {
                  await signOut();
                  router.replace("/");
                }}
                aria-label="Log out"
                title="Log out"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-ink/5 hover:text-ink active:scale-90"
              >
                <IconLogout size={20} />
              </button>
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {!focus && (
            <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-white/80 px-5 backdrop-blur-xl lg:hidden">
              <Logo href="/home" size={34} className="[&>span]:max-[400px]:hidden" />
              <StatChips />
            </header>
          )}
          <main id="main" className={cx("flex-1", !focus && "pb-28 lg:pb-0")}>
            {children}
          </main>
        </div>
      </div>

      {!focus && (
        <nav aria-label="Main" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-full bg-white/90 px-2 shadow-[var(--shadow-lift)] backdrop-blur-xl lg:hidden">
          <div className="flex h-16 items-center justify-between">
            {nav.map((n) => (
              <Link
                key={n.label}
                href={n.href}
                aria-current={isActive(n.match) ? "page" : undefined}
                className={cx("flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-bold transition active:scale-90", isActive(n.match) ? "text-brand-deep" : "text-ink-soft")}
              >
                <span className={cx("flex h-8 w-8 items-center justify-center rounded-[0.6rem] transition", isActive(n.match) || n.primary ? cx(n.tile, "text-white") : "")}>
                  <n.icon size={21} />
                </span>
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}

export function StatChips({ className = "" }: { className?: string }) {
  const s = useStats();
  return (
    <div className={cx("flex items-center gap-1.5", className)}>
      <span
        className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-display text-sm font-bold", s.activeToday ? "bg-orange-soft text-orange-deep" : "bg-ink/5 text-ink-soft")}
        title={`${s.streakDays}-day streak`}
      >
        <IconFlame size={17} /> {s.streakDays}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-sun-soft px-2.5 py-1 font-display text-sm font-bold text-ink" title={`${s.xp} XP in total`}>
        <IconBolt size={17} className="text-sun-deep" /> {s.xp}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-grape-soft px-2.5 py-1 font-display text-sm font-bold text-grape-deep" title={`Level ${s.level}`}>
        Lv {s.level}
      </span>
    </div>
  );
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
          "field h-11 appearance-none pl-9 pr-9 font-bold text-ink",
          compact ? "w-32 truncate text-sm" : "w-full",
        )}
        title="Language for questions and feedback"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {compact ? (l.code === "en" ? "English" : "Indonesia") : l.native}
          </option>
        ))}
      </select>
      <svg width="14" height="14" viewBox="0 0 24 24" className="pointer-events-none absolute right-3 text-ink-soft" aria-hidden="true">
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

export function Loading({ label = "Loading", full = false }: { label?: string; full?: boolean }) {
  return (
    <div className={cx("flex flex-col items-center justify-center gap-3", full ? "min-h-dvh" : "min-h-[60dvh]")} role="status">
      <Mascot pose="run" size={132} />
      <p className="t-head rounded-full bg-white/85 px-4 py-2 text-ink">{label}…</p>
    </div>
  );
}
