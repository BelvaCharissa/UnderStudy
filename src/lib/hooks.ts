"use client";

import { useMemo, useState } from "react";
import { useStore } from "./store";
import { computeProgress, isDue } from "./mastery";
import { useT, type Translate } from "./i18n";
import type { Material, TopicProgress } from "./types";
import { badges, dailyQuests, dayKey, levelInfo, streak, totalXp, xpByDay } from "./gamification";

const translated = new WeakMap<Material, Map<string, Material>>();

/** The book with its title and topics in the interface language. Cached, so it stays the same object between renders. */
function inLanguage(material: Material, t: Translate): Material {
  const copies = translated.get(material) ?? new Map<string, Material>();
  translated.set(material, copies);
  let copy = copies.get(t.language);
  if (!copy) {
    const known = material.translations?.[t.language];
    copy = {
      ...material,
      originalTitle: material.title,
      title: known?.title ?? t(material.title),
      topics: material.topics.map((topic, i) => ({ ...topic, title: known?.topics[i]?.title ?? t(topic.title), summary: known?.topics[i]?.summary ?? topic.summary })),
    };
    copies.set(t.language, copy);
  }
  return copy;
}

export function useMaterials(): Material[] {
  const t = useT();
  const materials = useStore((s) => s.materials);
  return useMemo(() => materials.map((m) => inLanguage(m, t)), [materials, t]);
}

export function useMaterial(id: string | null): Material | undefined {
  return useMaterials().find((m) => m.id === id);
}

export function useProgress(material: Material | undefined): TopicProgress[] {
  const answers = useStore((s) => s.answers);
  return useMemo(
    () => (material ? computeProgress(material.id, material.topics.map((t) => t.id), answers) : []),
    [material, answers],
  );
}

export function useAllProgress(): { material: Material; progress: TopicProgress[] }[] {
  const materials = useMaterials();
  const answers = useStore((s) => s.answers);
  return useMemo(
    () =>
      materials.map((m) => ({
        material: m,
        progress: computeProgress(m.id, m.topics.map((t) => t.id), answers),
      })),
    [materials, answers],
  );
}

export function useDue() {
  const all = useAllProgress();
  const [now] = useState(() => Date.now());
  return useMemo(() => {
    return all.flatMap(({ material, progress }) =>
      progress
        .filter((p) => isDue(p, now))
        .map((p) => ({ material, progress: p, topic: material.topics.find((t) => t.id === p.topicId)! })),
    );
  }, [all, now]);
}

/** The book to open when none is named in the link: one with a weak topic, or else the last one studied. */
export function useSuggestedMaterial(): Material | undefined {
  const all = useAllProgress();
  const lastStudied = (progress: TopicProgress[]) => Math.max(0, ...progress.map((p) => p.lastAt ?? 0));
  const recent = [...all].sort((a, b) => lastStudied(b.progress) - lastStudied(a.progress));
  return (recent.find(({ progress }) => progress.some((p) => p.status === "weak")) ?? recent[0])?.material;
}

export function useStats() {
  const answers = useStore((s) => s.answers);
  const sessions = useStore((s) => s.sessions);
  const goalXp = useStore((s) => s.profile.goalXp);
  const all = useAllProgress();
  const [today] = useState(() => dayKey(Date.now()));
  return useMemo(() => {
    const xp = totalXp(answers, sessions);
    const lvl = levelInfo(xp);
    const st = streak(answers, today);
    const todayXp = xpByDay(answers, sessions).get(today) ?? 0;
    const progress = all.flatMap((a) => a.progress);
    const strongTopics = progress.filter((p) => p.status === "strong").length;
    const recoveredTopics = progress.filter((p) => p.everWeak && p.status === "strong").length;
    const studiedMaterials = new Set(answers.map((a) => a.materialId)).size;
    return {
      xp,
      ...lvl,
      streakDays: st.days,
      activeToday: st.activeToday,
      todayXp,
      goalXp,
      quests: dailyQuests(answers, sessions, goalXp, today),
      badges: badges({ answers, xp, strongTopics, recoveredTopics, materials: studiedMaterials, levelsDone: sessions.length }),
      today,
    };
  }, [answers, sessions, goalXp, all, today]);
}
