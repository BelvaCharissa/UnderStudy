"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteEverything, deleteMaterial, updateSettings, useStore } from "@/lib/store";
import { speak } from "@/lib/speech";
import { LanguagePicker, Loading, PageHeader } from "@/components/shell";
import { Button, Card, Segmented, Switch } from "@/components/ui";
import { IconShield, IconSpeaker, IconTrash } from "@/components/icons";

export function SettingsView() {
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const s = useStore((st) => st.settings);
  const materials = useStore((st) => st.materials);
  const [confirm, setConfirm] = useState(false);
  if (!ready) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 lg:py-10">
      <PageHeader title="Settings" subtitle="Make Understudy comfortable to read and use." />

      <Card className="mb-5">
        <h2 className="mb-1 font-display text-xl font-bold">Language</h2>
        <p className="mb-3 text-sm text-ink-soft">
          Questions, feedback and tutor answers use this language. Quotes from your material stay in their original
          language, with a translate button.
        </p>
        <LanguagePicker />
      </Card>

      <Card className="mb-5">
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

      <Card className="mb-5">
        <h2 className="mb-1 flex items-center gap-2 font-display text-xl font-bold">
          <IconShield className="text-leaf-deep" /> Your data
        </h2>
        <p className="mb-4 text-sm text-ink-soft">
          There is no account. Your materials, answers and progress are saved only in this browser. When the AI makes
          questions or marks an answer, the relevant pages are sent for that request and are not stored on the server.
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
            <p className="mb-3 font-bold">Delete all materials, answers and settings from this browser? This can’t be undone.</p>
            <div className="flex flex-wrap gap-2">
              <Button
                tone="cherry"
                size="sm"
                onClick={async () => {
                  await deleteEverything();
                  setConfirm(false);
                  router.push("/");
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
  );
}
