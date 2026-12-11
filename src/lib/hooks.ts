"use client";

import { useMemo, useState } from "react";
import { useStore } from "./store";
import { computeProgress, isDue } from "./mastery";
import type { Material, TopicProgress } from "./types";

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
