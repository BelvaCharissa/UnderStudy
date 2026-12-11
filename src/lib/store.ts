"use client";

import { createStore, del, get, set, clear, keys } from "idb-keyval";
import { useSyncExternalStore } from "react";
import type { AnswerRecord, Material, Question, Settings } from "./types";
import { guessBrowserLanguage } from "./languages";

/**
 * Everything the learner adds stays in their own browser (IndexedDB).
 * The server only sees the material while it processes a request and stores nothing.
 */
const db = typeof window !== "undefined" ? createStore("understudy", "data") : undefined;

interface State {
  ready: boolean;
  materials: Material[];
  answers: AnswerRecord[];
  questions: Question[];
  settings: Settings;
}

const DEFAULT_SETTINGS: Settings = {
  language: "en",
  dyslexia: false,
  textScale: 1,
  reduceMotion: false,
  readAloud: false,
  onboarded: false,
};

let state: State = {
  ready: false,
  materials: [],
  answers: [],
  questions: [],
  settings: DEFAULT_SETTINGS,
};

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

let loading: Promise<void> | null = null;
export function loadStore(): Promise<void> {
  if (!db) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    const [materials, answers, questions, settings] = await Promise.all([
      get<Material[]>("materials", db),
      get<AnswerRecord[]>("answers", db),
      get<Question[]>("questions", db),
      get<Settings>("settings", db),
    ]);
    setState({
      ready: true,
      materials: materials ?? [],
      answers: answers ?? [],
      questions: questions ?? [],
      settings: { ...DEFAULT_SETTINGS, language: guessBrowserLanguage(), ...(settings ?? {}) },
    });
  })();
  return loading;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const serverState: State = { ...state };
export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(serverState),
  );
}

export function getState(): State {
  return state;
}

/* ---------------------------------------------------------------- writes */

export async function saveMaterial(m: Material) {
  const materials = [m, ...state.materials.filter((x) => x.id !== m.id)];
  setState({ materials });
  if (db) await set("materials", materials, db);
}

export async function deleteMaterial(id: string) {
  const materials = state.materials.filter((m) => m.id !== id);
  const answers = state.answers.filter((a) => a.materialId !== id);
  const questions = state.questions.filter((q) => q.materialId !== id);
  setState({ materials, answers, questions });
  if (db) await Promise.all([set("materials", materials, db), set("answers", answers, db), set("questions", questions, db)]);
}

export async function addAnswer(a: AnswerRecord) {
  const answers = [...state.answers, a];
  setState({ answers });
  if (db) await set("answers", answers, db);
}

export async function rememberQuestions(qs: Question[]) {
  const questions = [...state.questions, ...qs].slice(-400);
  setState({ questions });
  if (db) await set("questions", questions, db);
}

export async function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  setState({ settings });
  if (db) await set("settings", settings, db);
}

export async function deleteEverything() {
  if (db) {
    await clear(db);
    for (const k of await keys(db)) await del(k, db);
  }
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {}
  setState({ materials: [], answers: [], questions: [], settings: { ...DEFAULT_SETTINGS, language: guessBrowserLanguage() } });
}

export function uid(prefix = ""): string {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
