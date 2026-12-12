"use client";

import { useSyncExternalStore } from "react";
import { getLanguage, guessBrowserLanguage, LANGUAGES } from "../languages";
import hi from "./hi.json";
import id from "./id.json";

/**
 * Interface translations. The English text is the key, so components stay readable:
 * t("{0} of {1} topics", done, total). tests/i18n.test.mjs fails when a translation is missing.
 */
const DICTIONARIES: Record<string, Record<string, string>> = { id, hi };
const KEY = "understudy-language";

export interface Translate {
  (text: string, ...values: (string | number)[]): string;
  /** language code, e.g. "hi" */
  language: string;
  /** locale for dates and numbers, e.g. "hi-IN" */
  locale: string;
}

const translators = new Map<string, Translate>();

export function translatorFor(language: string): Translate {
  const known = translators.get(language);
  if (known) return known;
  const dictionary = DICTIONARIES[language] ?? {};
  const translate = (text: string, ...values: (string | number)[]) =>
    (dictionary[text] ?? text).replace(/\{(\d)\}/g, (_, i) => String(values[Number(i)] ?? ""));
  const t: Translate = Object.assign(translate, { language, locale: language === "en" ? "en-GB" : getLanguage(language).speech });
  translators.set(language, t);
  return t;
}

/* The chosen language lives outside the account store so the landing and login pages can use it too. */
let current: string | null = null;
const listeners = new Set<() => void>();

export function uiLanguage(): string {
  if (current) return current;
  const saved = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  current = LANGUAGES.some((l) => l.code === saved) ? saved! : guessBrowserLanguage();
  return current;
}

export function setUiLanguage(language: string) {
  if (typeof document !== "undefined") document.documentElement.lang = language;
  if (language === current) return;
  current = language;
  localStorage.setItem(KEY, language);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The interface language, re-rendering the component when it changes. */
export function useT(): Translate {
  return translatorFor(useSyncExternalStore(subscribe, uiLanguage, () => "en"));
}
