"use client";

import { useMemo, useState } from "react";
import { useStore } from "./store";
import { computeProgress, isDue } from "./mastery";
import type { Material, TopicProgress } from "./types";
import { badges, dailyQuests, dayKey, levelInfo, streak, totalXp, xpByDay } from "./gamification";

export function useMaterial(id: string | null): Material | undefined {
  return useStore((s) => (id ? s.materials.find((m) => m.id === id) : undefined));
}

export function useProgress(material: Material | undefined): TopicProgress[] {
  const answers = useStore((s) => s.answers);
  return useMemo(
    () => (material ? computeProgress(material.id, material.topics.map((t) => t.id), answers) : []),
    [material, answers],
  );
}

export function useAllProgress(): { material: Material; progress: TopicProgress[] }[] {
  const materials = useStore((s) => s.materials);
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
