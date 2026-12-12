"use client";

import { useEffect } from "react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { guessTextLanguage } from "@/lib/speech";
import { saveTranslation, useStore } from "@/lib/store";

const asked = new Set<string>();

/** Translates book and topic titles once per language and keeps the result with the book. */
export function BookTranslator() {
  const { language } = useT();
  const materials = useStore((s) => s.materials);

  useEffect(() => {
    const next = materials.find((m) => {
      if (m.translations?.[language] || asked.has(`${m.id}:${language}`)) return false;
      return guessTextLanguage(m.topics.map((t) => `${t.title} ${t.summary}`).join(" ")) !== language;
    });
    if (!next) return;
    asked.add(`${next.id}:${language}`);
    const texts = [next.title, ...next.topics.flatMap((t) => [t.title, t.summary])];
    api
      .translate({ texts, language })
      .then((r) => {
        if (r.demo || r.data.length !== texts.length) return;
        const [title, ...rest] = r.data;
        return saveTranslation(next.id, language, { title, topics: next.topics.map((_, i) => ({ title: rest[i * 2], summary: rest[i * 2 + 1] })) });
      })
      .catch(() => {
        /* the original titles stay on screen */
      });
  }, [materials, language]);

  return null;
}
