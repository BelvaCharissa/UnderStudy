"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";
import { Mascot } from "../mascot";
import { Button, Segmented, Spinner } from "../ui";

export function LoginView() {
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
    if (error) throw new Error(/invalid/i.test(error.message) ? "That email and password don’t match. Try again or create an account." : "We couldn’t log you in. Please try again.");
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
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "We couldn’t create your account.");
      }
      await signIn(email, password);
    } catch (err) {
      setError((err as Error).message);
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
      if (!res.ok) throw new Error(data.error ?? "Guest access isn’t available right now.");
      await signIn(data.email, data.password);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="grid min-h-dvh grid-cols-1 bg-cream lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-orange p-10 lg:flex">
        <Link href="/" className="flex items-center gap-2">
          <Mascot size={40} />
          <span className="font-display text-2xl font-bold text-ink">Understudy</span>
        </Link>
        <div>
          <Mascot mood={mode === "signup" ? "cheer" : "happy"} size={260} priority />
          <h2 className="mt-4 max-w-md font-display text-4xl font-bold leading-tight text-ink">
            {mode === "signup" ? "Your material. Your path. Your pace." : "Welcome back! Your path is waiting."}
          </h2>
          <p className="mt-2 max-w-md text-ink/80">Progress, XP and your exam plan are saved to your account and follow you to any device.</p>
        </div>
        <p className="text-sm text-ink/70">Edvinci AI Hackathon 2026 · AI for learning</p>
      </div>

      <div className="flex flex-col px-4 py-6 sm:px-8">
        <Link href="/" className="flex items-center gap-2 lg:hidden">
          <Mascot size={34} />
          <span className="font-display text-xl font-bold">Understudy</span>
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <h1 className="font-display text-3xl font-bold">{mode === "signup" ? "Create your account" : "Log in"}</h1>
          <p className="mt-1 text-ink-soft">{mode === "signup" ? "It takes 20 seconds. No email to confirm." : "Good to see you again."}</p>

          <Segmented
            className="mt-5"
            label="Account"
            value={mode}
            onChange={(v) => {
              setMode(v);
              setError(null);
            }}
            options={[
              { value: "login", label: "Log in" },
              { value: "signup", label: "Sign up" },
            ]}
          />

          <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
            {mode === "signup" && (
              <Field label="Your name" value={name} onChange={setName} autoComplete="given-name" placeholder="e.g. Belva" required />
            )}
            <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@example.com" required />
            <Field
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              minLength={mode === "signup" ? 8 : undefined}
              required
            />
            {error && (
              <p role="alert" className="rounded-2xl bg-cherry-soft px-4 py-3 font-semibold text-cherry-deep">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={!!busy} className="mt-1">
              {busy === "form" ? <Spinner /> : mode === "signup" ? "Create account" : "Log in"}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-sm font-bold text-ink-faint">
            <span className="h-0.5 flex-1 bg-line" /> or <span className="h-0.5 flex-1 bg-line" />
          </div>
          <Button tone="white" size="lg" onClick={guest} disabled={!!busy}>
            {busy === "guest" ? <Spinner /> : "Try without an account"}
          </Button>
          <p className="mt-2 text-center text-sm text-ink-soft">A private guest account is made for you. Your progress stays on it until you log out.</p>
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
        className="h-12 rounded-2xl border-2 border-line bg-white px-4 text-base outline-none transition focus:border-grape"
      />
    </label>
  );
}
