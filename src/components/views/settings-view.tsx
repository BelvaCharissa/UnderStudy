"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { deleteEverything, deleteMaterial, updateProfile, updateSettings, useStore } from "@/lib/store";
import { speak } from "@/lib/speech";
import { LANGUAGES } from "@/lib/languages";
import type { Profile } from "@/lib/types";
import { Loading, PageHeader, signOut } from "@/components/shell";
import { Mascot, type Pose } from "@/components/mascot";
import { Button, Segmented, Switch, cx } from "@/components/ui";
import { Art, type ArtName } from "@/components/art";
import { IconLogout, IconTrash, IconUser } from "@/components/icons";

const GOALS: { xp: Profile["goalXp"]; label: string; pose: Pose }[] = [
  { xp: 20, label: "Casual", pose: "sleep" },
  { xp: 50, label: "Regular", pose: "run" },
  { xp: 100, label: "Serious", pose: "rocket" },
];

export function SettingsView() {
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const s = useStore((st) => st.settings);
  const materials = useStore((st) => st.materials);
  const profile = useStore((st) => st.profile);
  const account = useStore((st) => st.account);
  const synced = useStore((st) => st.synced);
  const [name, setName] = useState(profile.name);
  const [confirmAll, setConfirmAll] = useState(false);
  const [confirmOne, setConfirmOne] = useState<string | null>(null);
  if (!ready) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl px-5 pb-10 pt-5 sm:px-8 lg:pt-10">
      <PageHeader title="Settings" />

      {/* profile */}
      <div className="flex items-center gap-4">
        <Mascot cycle={["wave", "dance"]} size={128} priority className="max-sm:h-24! max-sm:w-24!" />
        <label className="min-w-0 flex-1">
          <span className="sr-only">Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => (name.trim() ? updateProfile({ name: name.trim() }) : setName(profile.name))}
            maxLength={60}
            className="field t-title h-13 w-full px-4"
          />
          <span className="t-foot mt-2 block w-fit max-w-full truncate rounded-full bg-white/85 px-3 py-1">{account?.isGuest ? "Guest account" : account?.email || "Saved in this browser"}</span>
        </label>
      </div>

      <Group title="Daily goal">
        <div className="grid grid-cols-3 gap-2 p-4">
          {GOALS.map((g) => {
            const on = profile.goalXp === g.xp;
            return (
              <button key={g.xp} type="button" aria-pressed={on} onClick={() => updateProfile({ goalXp: g.xp })} className={cx("flex flex-col items-center rounded-2xl px-1 py-3 transition active:scale-95", on ? "bg-brand text-white" : "hover:bg-brand-soft")}>
                <Mascot pose={g.pose} size={72} />
                <span className="t-head mt-1">{g.label}</span>
                <span className="t-foot">{g.xp} XP a day</span>
              </button>
            );
          })}
        </div>
      </Group>

      <Group title="Learning" note="Quotes from your material stay in their original language, with a translate button.">
        <Row art="chat" label="Questions and feedback in" stack>
          <Segmented label="Language" value={s.language} onChange={(v) => updateSettings({ language: v })} options={LANGUAGES.map((l) => ({ value: l.code, label: l.native }))} />
        </Row>
        <Row art="megaphone">
          <Switch
            label="Read aloud"
            description="Speaks every new question and tutor answer."
            checked={s.readAloud}
            onChange={(v) => {
              updateSettings({ readAloud: v });
              if (v) speak("Questions will be read aloud.", "en");
            }}
          />
        </Row>
      </Group>

      <Group title="Reading">
        <Row art="notes" label="Text size" stack>
          <Segmented
            label="Text size"
            value={String(s.textScale)}
            onChange={(v) => updateSettings({ textScale: Number(v) as 1 | 1.15 | 1.3 })}
            options={[
              { value: "1", label: "Default" },
              { value: "1.15", label: "Large" },
              { value: "1.3", label: "Largest" },
            ]}
          />
        </Row>
        <Row art="glasses">
          <Switch label="Dyslexia-friendly font" description="Lexend, with wider letter and line spacing." checked={s.dyslexia} onChange={(v) => updateSettings({ dyslexia: v })} />
        </Row>
        <Row art="shoe">
          <Switch label="Reduce motion" description="Studdy stands still and screens stop sliding." checked={s.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} />
        </Row>
      </Group>

      <Group title="Your books" note={synced ? "Saved to your account. Only you can read them." : "Saved in this browser."}>
        {materials.length === 0 && <p className="px-4 py-4 text-ink-soft">No books yet.</p>}
        {materials.map((m) => (
          <Row key={m.id} art="pdf" label={m.title}>
            {confirmOne === m.id ? (
              <span className="flex shrink-0 gap-1">
                <Button size="sm" tone="cherry" onClick={() => deleteMaterial(m.id)}>
                  Delete
                </Button>
                <Button size="sm" tone="ghost" onClick={() => setConfirmOne(null)}>
                  Keep
                </Button>
              </span>
            ) : (
              <button onClick={() => setConfirmOne(m.id)} aria-label={`Delete ${m.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-cherry-soft hover:text-cherry-deep active:scale-90">
                <IconTrash size={19} />
              </button>
            )}
          </Row>
        ))}
      </Group>

      <Group title="Privacy and AI">
        <Info art="wand" title="How the AI is used">
          Google Gemini writes the topics, questions, marks and tutor answers using only your material. Every quote is checked against your material before it is shown as checked. If something isn’t in there, the tutor says so instead of guessing.
        </Info>
        <Info art="shield" title="Where your data goes">
          Your books, answers and progress are saved to your account so they follow you to any device. Text PDFs are read in your browser. Only the pages needed for a question, and any photos you add, are sent to Gemini.
        </Info>
      </Group>

      <Group title="Account">
        <button
          onClick={async () => {
            await signOut();
            router.replace("/");
          }}
          className="block w-full text-left transition hover:bg-paper active:bg-brand-soft"
        >
          <Row icon={<IconLogout size={22} />} label="Log out" />
        </button>
        {confirmAll ? (
          <div className="p-4">
            <p className="mb-3 font-bold">Delete all your books, answers and progress? This can’t be undone.</p>
            <div className="flex flex-wrap gap-2">
              <Button
                tone="cherry"
                onClick={async () => {
                  await deleteEverything();
                  setConfirmAll(false);
                  router.push("/onboarding");
                }}
              >
                Delete everything
              </Button>
              <Button tone="ghost" onClick={() => setConfirmAll(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmAll(true)} className="block w-full text-left text-cherry-deep transition hover:bg-cherry-soft">
            <Row icon={<IconTrash size={22} />} label="Delete all my data" />
          </button>
        )}
      </Group>

      <p className="t-foot mx-auto mt-8 flex w-fit items-center gap-2 rounded-full bg-white/85 px-4 py-2">
        <IconUser size={16} /> Understudy, Edvinci AI Hackathon 2026
      </p>
    </div>
  );
}

/** A titled list of rows with thin dividers, like the iPhone settings app. */
function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="t-head mb-2 w-fit rounded-full bg-white/85 px-4 py-1">{title}</h2>
      <div className="card divide-y divide-line overflow-hidden">{children}</div>
      {note && <p className="t-foot mt-2 w-fit rounded-2xl bg-white/85 px-4 py-1">{note}</p>}
    </section>
  );
}

function Lead({ art, icon }: { art?: ArtName; icon?: ReactNode }) {
  return art ? <Art name={art} size={38} /> : <span className="flex w-[38px] shrink-0 justify-center">{icon}</span>;
}

function Row({ art, icon, label, stack = false, children }: { art?: ArtName; icon?: ReactNode; label?: string; stack?: boolean; children?: ReactNode }) {
  if (stack)
    return (
      <div className="px-4 py-3">
        <div className="mb-3 flex items-center gap-3">
          <Lead art={art} icon={icon} />
          <span className="font-bold">{label}</span>
        </div>
        {children}
      </div>
    );
  return (
    <div className="flex min-h-15 items-center gap-3 px-4 py-1">
      <Lead art={art} icon={icon} />
      {label && <span className="min-w-0 flex-1 truncate font-bold">{label}</span>}
      {label ? children : <div className="min-w-0 flex-1">{children}</div>}
    </div>
  );
}

function Info({ art, title, children }: { art: ArtName; title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 px-4 transition hover:bg-paper">
        <Lead art={art} />
        <span className="flex-1 font-bold">{title}</span>
        <span className="text-xl text-ink-faint transition group-open:rotate-90" aria-hidden="true">
          ›
        </span>
      </summary>
      <p className="px-4 pb-4 text-[0.95rem] text-ink-soft sm:pl-16">{children}</p>
    </details>
  );
}
