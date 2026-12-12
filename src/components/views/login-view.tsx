"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { Logo } from "../logo";
import { LanguagePicker } from "../shell";
import { Mascot } from "../mascot";
import { Scene } from "../scene";
import { Button, Segmented, Spinner } from "../ui";
import { useT } from "@/lib/i18n";

export function LoginView() {
  const t = useT();
  const params = useSearchParams();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">(params.get("mode") === "signup" ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"form" | "guest" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const next = params.get("next");
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/home";

  async function signIn(e: string, p: string) {
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: e, password: p });
    if (error) throw new Error(/invalid/i.test(error.message) ? t("That email and password don’t match. Try again or create an account.") : t("We couldn’t log you in. Please try again."));
    router.replace(target);
    router.refresh();
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setError(null);
    setBusy("form");
    try {
      if (!supabaseConfigured) {
        router.replace(target);
        return;
      }
      if (mode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? t("We couldn’t create your account."));
      }
      await signIn(email, password);
    } catch (err) {
      setError(t((err as Error).message));
      setBusy(null);
    }
  }

  async function guest() {
    setError(null);
    setBusy("guest");
    try {
      if (!supabaseConfigured) {
        router.replace("/home");
        return;
      }
      const res = await fetch("/api/auth/guest", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Guest access isn’t available right now."));
      await signIn(data.email, data.password);
    } catch (err) {
      setError(t((err as Error).message));
      setBusy(null);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col px-5 py-5 sm:px-8">
      <Scene name="room" />
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-white/90 py-1.5 pl-2 pr-4 shadow-[var(--shadow-soft)]">
          <Logo size={36} />
        </span>
        <LanguagePicker compact />
      </div>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-4 py-6 lg:flex-row lg:gap-16">
        <div className="flex flex-col items-center text-center">
          <Mascot cycle={mode === "signup" ? ["jump", "rocket"] : ["wave", "dance"]} size={340} priority className="max-lg:h-40! max-lg:w-40!" />
          <p className="t-large mt-2 hidden max-w-sm lg:block">{mode === "signup" ? t("Let’s climb this together") : t("Welcome back, I kept your place")}</p>
        </div>
        <div className="card w-full max-w-md p-6 sm:p-8">
          <h1 className="t-large">{mode === "signup" ? t("Create your account") : t("Log in")}</h1>
          <p className="mt-1 text-ink-soft">{mode === "signup" ? t("It takes 20 seconds, with no email to confirm.") : t("Good to see you again.")}</p>

          <Segmented
            className="mt-5"
            label={t("Account")}
            value={mode}
            onChange={(v) => {
              setMode(v);
              setError(null);
            }}
            options={[
              { value: "login", label: t("Log in") },
              { value: "signup", label: t("Sign up") },
            ]}
          />

          <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
            {mode === "signup" && (
              <Field label={t("Your name")} value={name} onChange={setName} autoComplete="given-name" placeholder={t("e.g. Belva")} required />
            )}
            <Field label={t("Email")} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@example.com" required />
            <Field
              label={t("Password")}
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              placeholder={mode === "signup" ? t("At least 8 characters") : t("Your password")}
              minLength={mode === "signup" ? 8 : undefined}
              required
            />
            {error && (
              <p role="alert" className="rounded-2xl bg-cherry-soft px-4 py-3 font-semibold text-cherry-deep">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={!!busy} className="mt-1 w-full">
              {busy === "form" ? <Spinner /> : mode === "signup" ? t("Create account") : t("Log in")}
            </Button>
          </form>

          <div className="my-5 flex w-full items-center gap-4 text-sm font-bold text-ink-faint">
            <span className="h-0.5 flex-1 bg-line" />{" "}{t("or")}{" "}<span className="h-0.5 flex-1 bg-line" />
          </div>
          <Button tone="white" size="lg" onClick={guest} disabled={!!busy} className="w-full">
            {busy === "guest" ? <Spinner /> : t("Try without an account")}
          </Button>
          <p className="mx-auto mt-3 max-w-xs text-balance text-center text-sm text-ink-soft">{t("A private guest account is made for you. Your progress stays on it until you log out.")}</p>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  ...rest
}: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-bold">{label}</span>
      <input
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 field px-4 text-base"
      />
    </label>
  );
}
