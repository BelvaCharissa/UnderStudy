"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STARTERS, starterMaterial } from "@/lib/sample";
import { saveMaterials, uid, updateProfile, updateSettings, useStore } from "@/lib/store";
import { addDays, dayKey } from "@/lib/gamification";
import type { Exam, Profile } from "@/lib/types";
import { IconCheck, IconPlus, IconTrash } from "../icons";
import { Mascot } from "../mascot";
import { Button, CARD_SOFT, cx } from "../ui";

const GOALS: { xp: Profile["goalXp"]; label: string; note: string }[] = [
  { xp: 20, label: "Casual", note: "About 5 minutes a day" },
  { xp: 50, label: "Regular", note: "About 10 minutes a day" },
  { xp: 100, label: "Serious", note: "About 20 minutes a day" },
];

export function OnboardingView() {
  const router = useRouter();
  const account = useStore((s) => s.account);
  const profile = useStore((s) => s.profile);
  const language = useStore((s) => s.settings.language);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.name);
  const [goal, setGoal] = useState<Profile["goalXp"]>(profile.goalXp);
  const [picked, setPicked] = useState<string[]>(STARTERS.map((s) => s.id).slice(0, 3));
  const [today] = useState(() => dayKey(Date.now()));
  const [exams, setExams] = useState<Exam[]>(
    profile.exams.length ? profile.exams : [{ id: uid("e"), title: "Machine learning midterm", date: addDays(today, 14), materialId: STARTERS[0].id }],
  );
  const [busy, setBusy] = useState(false);

  const steps = ["About you", "Your exams", "Daily goal", "Materials"];
  const canNext = step === 0 ? name.trim().length > 0 : step === 3 ? picked.length > 0 : true;

  async function finish() {
    setBusy(true);
    const mats = picked.map((id) => starterMaterial(id)!).filter(Boolean);
    await saveMaterials(mats);
    await updateProfile({
      name: name.trim(),
      goalXp: goal,
      exams: exams.filter((e) => e.title.trim() && e.date).map((e) => ({ ...e, title: e.title.trim(), materialId: e.materialId && picked.includes(e.materialId) ? e.materialId : undefined })),
      onboarded: true,
      lastMaterialId: mats[0]?.id,
    });
    router.replace("/home");
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 py-5 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((s, i) => (
            <span key={s} className={cx("h-3 flex-1 rounded-full transition-colors", i <= step ? "bg-leaf" : "bg-ink/10")} />
          ))}
        </div>
        <span className="text-sm font-bold text-ink-soft">
          {step + 1}/{steps.length}
        </span>
      </div>

      <div className="mt-6 flex items-start gap-3">
        <Mascot mood={step === 3 ? "cheer" : step === 1 ? "think" : "happy"} size={120} priority className="shrink-0 max-sm:h-[84px]! max-sm:w-[84px]!" />
        <div className="relative mt-4 rounded-2xl border-2 border-line bg-white px-4 py-3 text-lg font-bold before:absolute before:-left-2 before:top-5 before:h-4 before:w-4 before:rotate-45 before:border-b-2 before:border-l-2 before:border-line before:bg-white">
          {step === 0 && (account?.isGuest ? "Hi there! I’m Studdy. What should I call you?" : `Hi! I’m Studdy, your study buddy. Is “${name || "you"}” what I should call you?`)}
          {step === 1 && `Nice to meet you, ${name.trim().split(/\s+/)[0]}! When are your exams? I’ll plan your studying around them.`}
          {step === 2 && "How much do you want to study each day? You can change this later."}
          {step === 3 && "Pick some materials to start with. You can add your own notes any time."}
        </div>
      </div>

      <div className="mt-6 flex-1">
        {step === 0 && (
          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-bold">Your name</span>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Belva"
                maxLength={60}
                className="h-14 rounded-2xl border-2 border-line bg-white px-4 text-lg outline-none focus:border-grape"
              />
            </label>
            <div>
              <p className="mb-1.5 font-bold">Questions and feedback in</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["en", "English"],
                  ["id", "Bahasa Indonesia"],
                ].map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => updateSettings({ language: code })}
                    className={cx(
                      "h-14 rounded-2xl border-2 font-bold transition",
                      language === code ? "border-sky bg-sky-soft text-ink" : "border-line bg-white text-ink-soft hover:border-line-strong",
                    )}
                    aria-pressed={language === code}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-3">
            {exams.map((e, i) => (
              <div key={e.id} className="grid grid-cols-1 gap-2 rounded-3xl border-2 border-line bg-white p-3 sm:grid-cols-[1fr_10rem_auto]">
                <input
                  value={e.title}
                  onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))}
                  placeholder="Exam name, e.g. Biology final"
                  aria-label="Exam name"
                  className="h-12 rounded-xl border-2 border-line px-3 outline-none focus:border-grape"
                />
                <input
                  type="date"
                  value={e.date}
                  min={today}
                  onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, date: ev.target.value } : x)))}
                  aria-label="Exam date"
                  className="h-12 rounded-xl border-2 border-line px-3 outline-none focus:border-grape"
                />
                <button
                  type="button"
                  onClick={() => setExams(exams.filter((_, j) => j !== i))}
                  className="flex h-12 items-center justify-center gap-1 rounded-xl px-3 font-bold text-ink-soft hover:bg-cherry-soft hover:text-cherry-deep"
                  aria-label={`Remove ${e.title || "exam"}`}
                >
                  <IconTrash size={18} />
                  <span className="sm:hidden">Remove</span>
                </button>
                <select
                  value={e.materialId ?? ""}
                  onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, materialId: ev.target.value || undefined } : x)))}
                  aria-label="Material for this exam"
                  className="h-12 rounded-xl border-2 border-line bg-white px-3 text-ink-soft outline-none focus:border-grape sm:col-span-3"
                >
                  <option value="">Material: decide later</option>
                  {STARTERS.map((s) => (
                    <option key={s.id} value={s.id}>
                      Material: {s.title}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <Button tone="white" onClick={() => setExams([...exams, { id: uid("e"), title: "", date: addDays(today, 7) }])}>
              <IconPlus size={20} /> Add an exam
            </Button>
            <p className="text-sm text-ink-soft">No exam coming up? Remove them all and continue. You can add exams later in Plan.</p>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 gap-2">
            {GOALS.map((g) => (
              <button
                key={g.xp}
                type="button"
                onClick={() => setGoal(g.xp)}
                aria-pressed={goal === g.xp}
                className={cx(
                  "flex items-center justify-between rounded-2xl border-2 px-5 py-4 text-left transition",
                  goal === g.xp ? "border-orange bg-orange-soft" : "border-line bg-white hover:border-line-strong",
                )}
              >
                <span>
                  <span className="block font-display text-xl font-bold">{g.label}</span>
                  <span className="text-ink-soft">{g.note}</span>
                </span>
                <span className="font-display text-lg font-bold text-orange-deep">{g.xp} XP</span>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {STARTERS.map((s) => {
              const on = picked.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])}
                  aria-pressed={on}
                  className={cx(
                    "relative flex flex-col rounded-3xl border-2 p-4 text-left transition",
                    on ? "border-leaf bg-white shadow-[0_4px_0_var(--color-leaf-deep)]" : "border-line bg-white hover:border-line-strong",
                  )}
                >
                  <span className={cx("mb-2 self-start rounded-full px-2.5 py-0.5 text-xs font-bold", CARD_SOFT[s.color])}>{s.subject}</span>
                  <span className="pr-8 font-display text-lg font-bold leading-tight">{s.title}</span>
                  <span className="mt-1 text-sm text-ink-soft">{s.blurb}</span>
                  <span className="mt-2 text-xs font-bold text-ink-faint">{s.topics.length} topics</span>
                  <span
                    className={cx(
                      "absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full border-2",
                      on ? "border-leaf bg-leaf text-ink" : "border-line bg-white",
                    )}
                  >
                    {on && <IconCheck size={16} />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 mt-6 flex gap-3 border-t-2 border-line bg-cream py-4">
        {step > 0 && (
          <Button tone="white" size="lg" onClick={() => setStep(step - 1)} disabled={busy}>
            Back
          </Button>
        )}
        <Button size="lg" className="flex-1" disabled={!canNext || busy} onClick={() => (step < 3 ? setStep(step + 1) : finish())}>
          {step < 3 ? "Continue" : busy ? "Setting up…" : `Start learning with ${picked.length} material${picked.length === 1 ? "" : "s"}`}
        </Button>
      </div>
    </div>
  );
}
