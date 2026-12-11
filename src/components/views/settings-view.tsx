"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteEverything, deleteMaterial, updateProfile, updateSettings, useStore } from "@/lib/store";
import { speak } from "@/lib/speech";
import { LanguagePicker, Loading, PageHeader, signOut } from "@/components/shell";
import { Button, Card, Segmented, Switch } from "@/components/ui";
import { IconLogout, IconShield, IconSpeaker, IconTrash, IconUser } from "@/components/icons";

export function SettingsView() {
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const s = useStore((st) => st.settings);
  const materials = useStore((st) => st.materials);
  const profile = useStore((st) => st.profile);
  const account = useStore((st) => st.account);
  const synced = useStore((st) => st.synced);
  const [name, setName] = useState(profile.name);
  const [confirm, setConfirm] = useState(false);
  if (!ready) return <Loading />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 lg:py-7">
      <PageHeader title="Settings" subtitle="Your profile, daily goal, language and reading preferences." />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
      <Card>
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
          <IconUser className="text-grape" /> Profile
        </h2>
        <label className="flex flex-col gap-1.5">
          <span className="font-bold">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && updateProfile({ name: name.trim() })}
            maxLength={60}
            className="h-12 rounded-2xl border-2 border-line bg-white px-4 outline-none focus:border-grape"
          />
        </label>
        <p className="mb-2 mt-4 font-bold">Daily goal</p>
        <Segmented
          label="Daily goal"
          value={String(profile.goalXp)}
          onChange={(v) => updateProfile({ goalXp: Number(v) as 20 | 50 | 100 })}
          options={[
            { value: "20", label: "Casual · 20 XP" },
            { value: "50", label: "Regular · 50" },
            { value: "100", label: "Serious · 100" },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold">{account?.isGuest ? "Guest account" : account?.email || "Local mode"}</p>
            <p className="text-xs text-ink-soft">{synced ? "Progress is saved to your account." : "Progress is saved in this browser."}</p>
          </div>
          <Button
            tone="white"
            size="sm"
            onClick={async () => {
              await signOut();
              router.replace("/");
            }}
          >
            <IconLogout size={17} /> Log out
          </Button>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-display text-xl font-bold">Language</h2>
        <p className="mb-3 text-sm text-ink-soft">
          Questions, feedback and tutor answers use this language. Quotes from your material stay in their original
          language, with a translate button.
        </p>
        <LanguagePicker />
      </Card>

      </div>
      <div className="flex flex-col gap-5">
      <Card>
        <h2 className="mb-1 font-display text-xl font-bold">Reading and accessibility</h2>
        <div className="divide-y divide-line">
          <Switch
            label="Dyslexia-friendly font"
            description="Uses Lexend with wider letter and line spacing."
            checked={s.dyslexia}
            onChange={(v) => updateSettings({ dyslexia: v })}
          />
          <div className="py-3">
            <p className="mb-2 font-bold">Text size</p>
            <Segmented
              label="Text size"
              value={String(s.textScale)}
              onChange={(v) => updateSettings({ textScale: Number(v) as 1 | 1.15 | 1.3 })}
              options={[
                { value: "1", label: "Default" },
                { value: "1.15", label: "Large" },
                { value: "1.3", label: "Extra large" },
              ]}
            />
          </div>
          <Switch
            label="Read questions aloud"
            description="Each new question and tutor answer is spoken with your device's voice."
            checked={s.readAloud}
            onChange={(v) => {
              updateSettings({ readAloud: v });
              if (v) speak("Questions will be read aloud.", "en");
            }}
          />
          <Switch label="Reduce motion" description="Turns off bouncing and sliding animations." checked={s.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} />
        </div>
        <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft">
          <IconSpeaker size={16} /> Use the microphone button on any question to speak your answer.
        </p>
      </Card>

      </div>
      </div>
      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <Card>
        <h2 className="mb-1 flex items-center gap-2 font-display text-xl font-bold">
          <IconShield className="text-leaf-deep" /> Your data
        </h2>
        <p className="mb-4 text-sm text-ink-soft">
          Your materials, answers and progress are saved to your account so they follow you to any device, and only
          you can read them. When the AI makes questions or marks an answer, the relevant pages are sent for that
          request only.
        </p>
        {materials.length > 0 && (
          <ul className="mb-4 divide-y divide-line rounded-2xl bg-cream">
            {materials.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0 truncate font-semibold">{m.title}</span>
                <button
                  onClick={() => deleteMaterial(m.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold text-cherry-deep hover:bg-cherry-soft"
                  aria-label={`Delete ${m.title}`}
                >
                  <IconTrash size={16} /> Delete
                </button>
              </li>
            ))}
          </ul>
        )}
        {confirm ? (
          <div className="rounded-2xl bg-cherry-soft p-4">
            <p className="mb-3 font-bold">Delete all your materials, answers and progress from your account? This can’t be undone.</p>
            <div className="flex flex-wrap gap-2">
              <Button
                tone="cherry"
                size="sm"
                onClick={async () => {
                  await deleteEverything();
                  setConfirm(false);
                  router.push("/onboarding");
                }}
              >
                <IconTrash size={17} /> Delete everything
              </Button>
              <Button tone="white" size="sm" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button tone="white" onClick={() => setConfirm(true)}>
            <IconTrash size={18} /> Delete all my data
          </Button>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 font-display text-xl font-bold">How the AI is used</h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-ink-soft">
          <li>Topics, questions, marking and tutor answers are written by Google Gemini, using only your material.</li>
          <li>Every quote is checked against your material before it is shown; a quote that can’t be found is not marked as checked.</li>
          <li>If something isn’t in your material, the tutor says so instead of guessing, and answers are never marked wrong using outside facts.</li>
          <li>Text PDFs are read in your browser. Photos and scanned pages are read by Gemini.</li>
        </ul>
      </Card>
      </div>
    </div>
  );
}
