"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STARTERS, starterMaterial } from "@/lib/sample";
import { deleteMaterial, saveMaterials, uid, updateProfile, updateSettings, useStore } from "@/lib/store";
import { addDays, dayKey } from "@/lib/gamification";
import { api } from "@/lib/api";
import { createMaterial, type Article } from "@/lib/library";
import type { Exam, Profile } from "@/lib/types";
import { BookButton } from "../book";
import { TopicSearch } from "../topic-search";
import { IconPlus, IconTrash } from "../icons";
import { Mascot, type Pose } from "../mascot";
import { Button, cx, Spinner } from "../ui";
import { useMaterials } from "@/lib/hooks";
import { LANGUAGES } from "@/lib/languages";
import { useT } from "@/lib/i18n";

const GOALS: { xp: Profile["goalXp"]; label: string; note: string; pose: Pose }[] = [
  { xp: 20, label: "Casual", note: "5 minutes a day", pose: "sleep" },
  { xp: 50, label: "Regular", note: "10 minutes a day", pose: "run" },
  { xp: 100, label: "Serious", note: "20 minutes a day", pose: "rocket" },
];

export function OnboardingView() {
  const t = useT();
  const router = useRouter();
  const account = useStore((s) => s.account);
  const profile = useStore((s) => s.profile);
  const language = useStore((s) => s.settings.language);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.name);
  const [goal, setGoal] = useState<Profile["goalXp"]>(profile.goalXp);
  const [picked, setPicked] = useState<string[]>([STARTERS[1].id]);
  const [today] = useState(() => dayKey(Date.now()));
  const [exams, setExams] = useState<Exam[]>(profile.exams);
  const [addFiles, setAddFiles] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const saved = useMaterials();
  const own = saved.filter((m) => !STARTERS.some((b) => b.id === m.id));
  const chosen = [...own, ...STARTERS.filter((b) => picked.includes(b.id))];
  const [busy, setBusy] = useState(false);

  const steps = [t("About you"), t("Your books"), t("Your exams"), t("Daily goal")];
  const canNext = step === 0 ? name.trim().length > 0 : step === 1 ? !adding && (chosen.length > 0 || addFiles) : true;

  async function addArticle(a: Article) {
    setAdding(a.title);
    setError(null);
    try {
      const page = await api.fetchUrl({ url: a.url });
      await createMaterial({ title: a.title, kind: "web", pages: page.pages, language, count: saved.length, source: a.url, subject: "Wikipedia" });
    } catch (e) {
      setError(t((e as Error).message));
    } finally {
      setAdding(null);
    }
  }

  function next() {
    // Suggest an exam for the first chosen book, so the plan has something to work with.
    if (step === 1 && !exams.length && chosen[0]) setExams([{ id: uid("e"), title: t("{0} exam", chosen[0].title), date: addDays(today, 14), materialId: chosen[0].id }]);
    setStep(step + 1);
  }

  async function finish() {
    setBusy(true);
    const mats = picked.map((id) => starterMaterial(id)!).filter(Boolean);
    await saveMaterials(mats);
    await updateProfile({
      name: name.trim(),
      goalXp: goal,
      exams: exams.filter((e) => e.title.trim() && e.date).map((e) => ({ ...e, title: e.title.trim(), materialId: chosen.some((m) => m.id === e.materialId) ? e.materialId : undefined })),
      onboarded: true,
      lastMaterialId: chosen[0]?.id,
    });
    router.replace(addFiles ? "/add" : "/home");
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-6 sm:px-8">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-label={t("Step {0} of {1}", step + 1, steps.length)}>
          {steps.map((s, i) => (
            <span key={s} className={cx("h-3 flex-1 rounded-full transition-colors", i <= step ? "bg-brand" : "bg-white/70")} />
          ))}
        </div>
        <span className="t-foot rounded-full bg-white/85 px-3 py-1">
          {step + 1}/{steps.length}
        </span>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <Mascot pose={(["wave", "juggle", "calendar", "dance"] as Pose[])[step]} size={168} priority className="max-sm:h-24! max-sm:w-24!" />
        <div className="relative rounded-3xl bg-white px-5 py-4 t-title shadow-[var(--shadow-soft)] before:absolute before:-left-1.5 before:top-1/2 before:h-5 before:w-5 before:-translate-y-1/2 before:rotate-45 before:bg-white">
          {step === 0 && (account?.isGuest ? t("Hi there! I’m Studdy. What should I call you?") : t("Hi! I’m Studdy, your study buddy. Is “{0}” what I should call you?", name || "you"))}
          {step === 1 && t("Nice to meet you, {0}! What are you studying?", name.trim().split(/\s+/)[0])}
          {step === 2 && t("When are your exams? I’ll plan your studying around them.")}
          {step === 3 && t("How much do you want to study each day? You can change this later.")}
        </div>
      </div>

      <div className="mt-6 flex-1">
        {step === 0 && (
          <div className="card flex flex-col gap-6 p-5 sm:p-7">
            <label className="flex flex-col gap-1.5">
              <span className="font-bold">{t("Your name")}</span>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("Your first name")}
                maxLength={60}
                className="h-14 field px-4 text-lg"
              />
            </label>
            <div>
              <p className="mb-1.5 font-bold">{t("Language")}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {LANGUAGES.map(({ code, native: label }) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => updateSettings({ language: code })}
                    className={cx(
                      "min-h-14 rounded-full font-bold transition active:scale-95",
                      language === code ? "bg-brand text-white" : "bg-brand-soft text-brand-deep hover:bg-brand/15",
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
          <div className="flex flex-col gap-7">
            <div className="card p-5">
              <p className="t-head mb-3">{t("Look up any topic")}</p>
              <TopicSearch onPick={addArticle} busy={!!adding} />
              {adding && (
                <p role="status" className="mt-3 flex items-center gap-2 font-bold text-brand">
                  <Spinner />{" "}{t("Reading “{0}” and finding its topics…", adding)}
                </p>
              )}
              {error && (
                <p role="alert" className="mt-3 font-bold text-cherry-deep">
                  {error}
                </p>
              )}
            </div>

            <ul className="shelf grid grid-cols-2 sm:grid-cols-4" aria-label={t("Books to start with")}>
              {own.map((m) => (
                <li key={m.id} className="shelf-slot">
                  <BookButton color={m.color} subject={t(m.subject ?? "Added by you")} title={m.title} note={t("{0} topics", m.topics.length)} selected onClick={() => deleteMaterial(m.id)} />
                </li>
              ))}
              {STARTERS.map((b) => (
                <li key={b.id} className="shelf-slot">
                  <BookButton
                    color={b.color}
                    subject={t(b.subject)}
                    title={t(b.title)}
                    note={t("{0} topics", b.topics.length)}
                    selected={picked.includes(b.id)}
                    onClick={() => setPicked(picked.includes(b.id) ? picked.filter((x) => x !== b.id) : [...picked, b.id])}
                  />
                </li>
              ))}
            </ul>

            <label className="card flex cursor-pointer items-center gap-4 p-4 transition active:scale-[0.98]">
              <Mascot pose="papers" size={76} />
              <span className="flex-1">
                <span className="t-head block">{t("I have my own files")}</span>
                <span className="text-sm text-ink-soft">{t("PDF, photo of notes, text or a link. We’ll add them right after this.")}</span>
              </span>
              <input type="checkbox" checked={addFiles} onChange={(e) => setAddFiles(e.target.checked)} className="h-6 w-6 accent-brand" />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-3">
            {exams.map((e, i) => (
              <div key={e.id} className="card grid grid-cols-1 gap-2 p-4 sm:grid-cols-[1fr_10rem_auto]">
                <input
                  value={e.title}
                  onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))}
                  placeholder={t("Exam name, e.g. Biology final")}
                  aria-label={t("Exam name")}
                  className="h-12 field px-3"
                />
                <input
                  type="date"
                  value={e.date}
                  min={today}
                  onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, date: ev.target.value } : x)))}
                  aria-label={t("Exam date")}
                  className="h-12 field px-3"
                />
                <button
                  type="button"
                  onClick={() => setExams(exams.filter((_, j) => j !== i))}
                  className="flex h-12 items-center justify-center gap-1 rounded-xl px-3 font-bold text-ink-soft hover:bg-cherry-soft hover:text-cherry-deep"
                  aria-label={t("Remove {0}", e.title || "exam")}
                >
                  <IconTrash size={18} />
                  <span className="sm:hidden">{t("Remove")}</span>
                </button>
                <select
                  value={e.materialId ?? ""}
                  onChange={(ev) => setExams(exams.map((x, j) => (j === i ? { ...x, materialId: ev.target.value || undefined } : x)))}
                  aria-label={t("Material for this exam")}
                  className="h-12 field px-3 text-ink-soft sm:col-span-3"
                >
                  <option value="">{t("Material: decide later")}</option>
                  {chosen.map((m) => (
                    <option key={m.id} value={m.id}>{t("Material: {0}", m.title)}</option>
                  ))}
                </select>
              </div>
            ))}
            <Button tone="white" onClick={() => setExams([...exams, { id: uid("e"), title: "", date: addDays(today, 7) }])}>
              <IconPlus size={20} />{" "}{t("Add an exam")}
            </Button>
            <p className="t-foot w-fit rounded-full bg-white/85 px-4 py-2">{t("No exam coming up? Just continue. You can add one later in Plan.")}</p>
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-3 gap-3">
            {GOALS.map((g) => (
              <button key={g.xp} type="button" onClick={() => setGoal(g.xp)} aria-pressed={goal === g.xp} className="group flex flex-col items-center gap-2 text-center transition active:scale-95">
                <span
                  className={cx(
                    "flex aspect-square w-full max-w-40 items-center justify-center rounded-full border-[6px] transition",
                    goal === g.xp ? "border-brand bg-white shadow-[var(--shadow-lift)]" : "border-white/70 bg-white/60 group-hover:bg-white/85",
                  )}
                >
                  <Mascot pose={g.pose} size={112} className="max-sm:h-18! max-sm:w-18!" />
                </span>
                <span className={cx("t-head rounded-full px-4 py-1", goal === g.xp ? "bg-brand text-white" : "bg-white/85")}>{t(g.label)}</span>
                <span className="t-foot">{t(g.note)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="sticky bottom-3 z-20 mt-8 flex gap-3">
        {step > 0 && (
          <Button tone="white" size="lg" onClick={() => setStep(step - 1)} disabled={busy}>
            {t("Back")}
          </Button>
        )}
        <Button size="lg" className="flex-1" disabled={!canNext || busy} onClick={() => (step < 3 ? next() : finish())}>
          {step < 3 ? t("Continue") : busy ? t("Setting up…") : addFiles ? t("Add my files") : t("Start learning")}
        </Button>
      </div>
    </div>
  );
}
