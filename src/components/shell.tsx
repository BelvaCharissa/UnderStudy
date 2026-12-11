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
import { Mascot } from "./mascot";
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
    { href: "/home", label: "Home", icon: IconHome, match: ["/home"] },
    { href: lastMaterial ? `/material?id=${lastMaterial}` : "/add", label: "Learn", icon: IconMap, match: ["/material", "/ask"] },
    { href: "/add", label: "Add", icon: IconPlus, primary: true, match: ["/add"] },
    { href: "/plan", label: "Plan", icon: IconCalendar, match: ["/plan"] },
    { href: "/settings", label: "Settings", icon: IconGear, match: ["/settings"] },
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
      <div className="flex min-h-dvh">
        {!focus && (
          <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r-2 border-line bg-paper px-3 py-5 lg:flex xl:w-64">
            <Link href="/home" className="mb-5 flex items-center gap-2 px-3">
              <Mascot size={40} />
              <span className="font-display text-2xl font-bold">Understudy</span>
            </Link>
            <nav aria-label="Main" className="flex flex-col gap-1">
              {nav.map((n) => (
                <Link
                  key={n.label}
                  href={n.href}
                  aria-current={isActive(n.match) ? "page" : undefined}
                  className={cx(
                    "flex h-12 items-center gap-3 rounded-2xl border-2 px-4 font-display text-[1.02rem] font-semibold tracking-wide transition",
                    isActive(n.match) ? "border-orange/60 bg-orange-soft text-ink" : "border-transparent text-ink-soft hover:bg-ink/5 hover:text-ink",
                  )}
                >
                  <n.icon size={22} />
                  {n.label === "Add" ? "Add material" : n.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto rounded-2xl bg-white p-3 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-grape font-display text-lg font-bold text-white">
                  {(name || "G").slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold leading-tight">{name || "Guest"}</p>
                  <p className="truncate text-xs text-ink-soft">{account?.isGuest ? "Guest account" : account?.email}</p>
                </div>
              </div>
              <button
                onClick={async () => {
                  await signOut();
                  router.replace("/");
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold text-ink-soft hover:bg-ink/5 hover:text-ink"
              >
                <IconLogout size={17} /> Log out
              </button>
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {!focus && (
            <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b-2 border-line bg-cream/95 px-4 py-2.5 backdrop-blur lg:hidden">
              <Link href="/home" className="flex items-center gap-2">
                <Mascot size={34} />
                <span className="font-display text-xl font-bold max-[380px]:hidden">Understudy</span>
              </Link>
              <StatChips />
            </header>
          )}
          <main id="main" className={cx("flex-1", !focus && "pb-28 lg:pb-0")}>
            {children}
          </main>
        </div>
      </div>

      {!focus && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden">
          <div className="mx-auto flex max-w-md items-end justify-between">
            {nav.map((n) =>
              n.primary ? (
                <Link
                  key={n.label}
                  href={n.href}
                  aria-label="Add material"
                  className="-mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange text-ink shadow-[0_4px_0_var(--color-orange-deep)]"
                >
                  <IconPlus size={28} />
                </Link>
              ) : (
                <Link
                  key={n.label}
                  href={n.href}
                  aria-current={isActive(n.match) ? "page" : undefined}
                  className={cx(
                    "flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[0.72rem] font-bold",
                    isActive(n.match) ? "bg-orange-soft text-orange-deep" : "text-ink-soft",
                  )}
                >
                  <n.icon size={23} />
                  {n.label}
                </Link>
              ),
            )}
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
          "h-11 appearance-none rounded-2xl border-2 border-line bg-white pl-9 pr-9 font-bold text-ink outline-none focus:border-grape",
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
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-[2.1rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Loading({ label = "Loading", full = false }: { label?: string; full?: boolean }) {
  return (
    <div className={cx("flex flex-col items-center justify-center gap-3", full ? "min-h-dvh" : "min-h-[60dvh]")} role="status">
      <Mascot mood="think" size={96} className="animate-bob" />
      <p className="font-bold text-ink-soft">{label}…</p>
    </div>
  );
}
