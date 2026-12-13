"use client";

import { createStore, get, set, clear, type UseStore } from "idb-keyval";
import { useSyncExternalStore } from "react";
import type { AnswerRecord, Material, Profile, Question, SessionRecord, Settings } from "./types";
import { setUiLanguage, uiLanguage } from "./i18n";

/**
 * Per-account state. The server (Postgres, via /api/state) is the source of truth so progress follows
 * the learner across devices; IndexedDB keeps a local copy so screens open instantly and work offline.
 */

export interface Account {
  id: string;
  name: string;
  email: string;
  isGuest: boolean;
}

interface State {
  ready: boolean;
  account: Account | null;
  /** false when the server can't store data (e.g. no database configured) */
  synced: boolean;
  materials: Material[];
  answers: AnswerRecord[];
  questions: Question[];
  sessions: SessionRecord[];
  settings: Settings;
  profile: Profile;
}

type Key = "materials" | "answers" | "questions" | "sessions" | "settings" | "profile";
const KEYS: Key[] = ["materials", "answers", "questions", "sessions", "settings", "profile"];

export const DEFAULT_SETTINGS: Settings = {
  language: "en",
  dyslexia: false,
  textScale: 1,
  reduceMotion: false,
  readAloud: false,
  sound: true,
};

export const DEFAULT_PROFILE: Profile = {
  name: "",
  goalXp: 50,
  exams: [],
  onboarded: false,
  createdAt: 0,
};

const EMPTY: State = {
  ready: false,
  account: null,
  synced: false,
  materials: [],
  answers: [],
  questions: [],
  sessions: [],
  settings: DEFAULT_SETTINGS,
  profile: DEFAULT_PROFILE,
};

let state: State = EMPTY;
let db: UseStore | undefined;

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

/* ------------------------------------------------------------------ sync */

const timers = new Map<Key, ReturnType<typeof setTimeout>>();
function persist(key: Key) {
  const value = state[key];
  if (db) set(key, value, db).catch(() => {});
  if (!state.synced) return;
  clearTimeout(timers.get(key));
  timers.set(
    key,
    setTimeout(() => {
      fetch("/api/state", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key, value: state[key] }),
        keepalive: true,
      }).catch(() => {});
    }, 700),
  );
}

let loadingFor: string | null = null;
let loading: Promise<void> | null = null;

export function loadStore(account: Account): Promise<void> {
  if (loadingFor === account.id && loading) return loading;
  loadingFor = account.id;
  loading = (async () => {
    db = createStore(`understudy-${account.id}`, "data");
    const local = Object.fromEntries(await Promise.all(KEYS.map(async (k) => [k, await get(k, db!)]))) as Partial<State>;
    let server: Partial<State> | null = null;
    let synced = false;
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (res.ok) {
        server = (await res.json()).state as Partial<State>;
        synced = true;
      }
    } catch {}
    const pick = <K extends Key>(k: K): State[K] | undefined => (server && server[k] !== undefined ? server[k] : local[k]) as State[K] | undefined;
    const settings = { ...DEFAULT_SETTINGS, language: uiLanguage(), ...(pick("settings") ?? {}) };
    setUiLanguage(settings.language);
    const profile = { ...DEFAULT_PROFILE, name: account.name, createdAt: Date.now(), ...(pick("profile") ?? {}) };
    setState({
      ready: true,
      account,
      synced,
      materials: pick("materials") ?? [],
      answers: pick("answers") ?? [],
      questions: pick("questions") ?? [],
      sessions: pick("sessions") ?? [],
      settings,
      profile,
    });
    // First time on the server for this account: upload what this browser already has.
    if (synced && server) for (const k of KEYS) if (server[k] === undefined && local[k] !== undefined) persist(k);
  })();
  return loading;
}

export function resetStore() {
  loadingFor = null;
  loading = null;
  db = undefined;
  state = EMPTY;
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(EMPTY),
  );
}

export function getState(): State {
  return state;
}

/* ---------------------------------------------------------------- writes */

function write<K extends Key>(key: K, value: State[K]) {
  setState({ [key]: value } as Partial<State>);
  persist(key);
}

export async function saveMaterial(m: Material) {
  write("materials", [m, ...state.materials.filter((x) => x.id !== m.id)]);
}

export async function saveMaterials(ms: Material[]) {
  const ids = new Set(ms.map((m) => m.id));
  write("materials", [...ms, ...state.materials.filter((x) => !ids.has(x.id))]);
}

export async function saveTranslation(id: string, language: string, translation: NonNullable<Material["translations"]>[string]) {
  write("materials", state.materials.map((m) => (m.id === id ? { ...m, translations: { ...m.translations, [language]: translation } } : m)));
}

export async function deleteMaterial(id: string) {
  write("materials", state.materials.filter((m) => m.id !== id));
  write("answers", state.answers.filter((a) => a.materialId !== id));
  write("questions", state.questions.filter((q) => q.materialId !== id));
  write("sessions", state.sessions.filter((s) => s.materialId !== id));
  write("profile", { ...state.profile, exams: state.profile.exams.map((e) => (e.materialId === id ? { ...e, materialId: undefined } : e)) });
}

export async function addAnswer(a: AnswerRecord) {
  write("answers", [...state.answers, a]);
}

/** Replaces the mark of a saved answer, after a second look. */
export async function updateGrade(id: string, grade: AnswerRecord["grade"]) {
  write("answers", state.answers.map((a) => (a.id === id ? { ...a, grade } : a)));
}

export async function addSession(s: SessionRecord) {
  write("sessions", [...state.sessions, s]);
}

export async function rememberQuestions(qs: Question[]) {
  write("questions", [...state.questions, ...qs].slice(-400));
}

export async function updateSettings(patch: Partial<Settings>) {
  if (patch.language) setUiLanguage(patch.language);
  write("settings", { ...state.settings, ...patch });
}

export async function updateProfile(patch: Partial<Profile>) {
  write("profile", { ...state.profile, ...patch });
}

/** Removes every material, answer and setting for this account, here and on the server. */
export async function deleteEverything() {
  if (db) await clear(db);
  try {
    await fetch("/api/state", { method: "DELETE" });
  } catch {}
  setState({
    materials: [],
    answers: [],
    questions: [],
    sessions: [],
    settings: { ...DEFAULT_SETTINGS, language: state.settings.language },
    profile: { ...DEFAULT_PROFILE, name: state.profile.name, goalXp: state.profile.goalXp, createdAt: Date.now() },
  });
}

export function uid(prefix = ""): string {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
