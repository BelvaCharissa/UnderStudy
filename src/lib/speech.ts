"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getLanguage } from "./languages";

/** Read text aloud with the browser's built-in voices. */
export function speak(text: string, lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = getLanguage(lang).speech;
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}

/** Says one line and calls `onEnd` once. Some browsers never report the end, so a timer based on the length steps in. */
export function speakLine(text: string, lang: string, onEnd: () => void = () => {}) {
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    onEnd();
  };
  const readingTime = 1_500 + text.length * 45;
  if (!speechSupported() || !pickVoice(lang)) {
    // No voice for this language: the line stays on screen long enough to read it.
    const timer = setTimeout(onEnd, readingTime);
    return void timer;
  }
  const timer = setTimeout(end, readingTime * 2.5);
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = getLanguage(lang).speech;
  u.voice = pickVoice(lang) ?? null;
  u.onend = end;
  u.onerror = end;
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

const noop = () => () => {};

type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

/** Speech-to-text answers via the Web Speech API (Chrome, Edge, Safari). */
export function useDictation(lang: string, onText: (finalText: string) => void) {
  const supported = useSyncExternalStore(
    noop,
    () => {
      const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
      return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
    },
    () => false,
  );
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const cb = useRef(onText);
  useEffect(() => {
    cb.current = onText;
  });
  useEffect(() => () => rec.current?.stop(), []);

  const start = useCallback(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = getLanguage(lang).speech;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let fin = "";
      let mid = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) fin += res[0].transcript;
        else mid += res[0].transcript;
      }
      if (fin) cb.current(fin.trim());
      setInterim(mid);
    };
    r.onerror = (e) => {
      setError(e.error === "not-allowed" ? "Microphone access was blocked. Allow it in your browser to speak your answer." : "Could not hear that. Try again.");
      setListening(false);
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
    };
    rec.current = r;
    setError(null);
    r.start();
    setListening(true);
  }, [lang]);

  const stop = useCallback(() => rec.current?.stop(), []);
  return { supported, listening, interim, error, start, stop };
}

/** Rough guess between the supported languages, so original text is read with a matching voice. */
export function guessTextLanguage(text: string): "en" | "id" | "hi" {
  if ((text.match(/[\u0900-\u097F]/g) ?? []).length > text.length / 5) return "hi";
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const id = new Set(["yang", "dan", "di", "ini", "itu", "dengan", "untuk", "dari", "adalah", "pada", "tidak", "akan", "dalam", "atau", "juga"]);
  const en = new Set(["the", "and", "of", "to", "is", "in", "that", "for", "are", "with", "this", "as", "on", "it", "be"]);
  let a = 0;
  let b = 0;
  for (const w of words.slice(0, 400)) {
    if (id.has(w)) a++;
    if (en.has(w)) b++;
  }
  return a > b ? "id" : "en";
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const tag = getLanguage(lang).speech.toLowerCase();
  const base = tag.slice(0, 2);
  const voices = window.speechSynthesis.getVoices();
  const matching = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(base));
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang.toLowerCase().replace("_", "-") === tag ? 4 : 0) + (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0);
  return matching.sort((x, y) => score(y) - score(x))[0];
}

export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/**
 * Reads a list of short segments one after another, tracking which one is being spoken.
 * Pausing cancels the current utterance and resuming restarts that segment, which is more reliable
 * across browsers than speechSynthesis.pause().
 */
export function useNarrator(segments: { text: string; lang: string }[], rate: number) {
  const supported = useSyncExternalStore(noop, speechSupported, () => false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const run = useRef(0);

  const speakFrom = useCallback(
    (i: number) => {
      if (!speechSupported()) return;
      const token = ++run.current;
      window.speechSynthesis.cancel();
      const step = (k: number) => {
        if (token !== run.current) return;
        if (k >= segments.length) {
          setPlaying(false);
          setIndex(0);
          return;
        }
        setIndex(k);
        const seg = segments[k];
        const u = new SpeechSynthesisUtterance(seg.text);
        u.lang = getLanguage(seg.lang).speech;
        const v = pickVoice(seg.lang);
        if (v) u.voice = v;
        u.rate = rate;
        u.onend = () => step(k + 1);
        u.onerror = (e) => {
          if (e.error !== "interrupted" && e.error !== "canceled") step(k + 1);
        };
        window.speechSynthesis.speak(u);
      };
      setPlaying(true);
      step(i);
    },
    [segments, rate],
  );

  const pause = useCallback(() => {
    run.current++;
    if (speechSupported()) window.speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  // Changing the speed while playing restarts the current sentence at the new speed.
  const latest = useRef({ playing: false, index: 0 });
  useEffect(() => {
    latest.current = { playing, index };
  });
  const prevRate = useRef(rate);
  useEffect(() => {
    if (prevRate.current === rate) return;
    prevRate.current = rate;
    if (latest.current.playing) speakFrom(latest.current.index);
  }, [rate, speakFrom]);

  // Stop when leaving the page or when the text changes.
  useEffect(
    () => () => {
      run.current++;
      if (speechSupported()) window.speechSynthesis.cancel();
    },
    [segments],
  );

  return {
    supported,
    index,
    playing,
    play: () => speakFrom(index),
    pause,
    jump: (i: number) => (playing ? speakFrom(Math.max(0, Math.min(segments.length - 1, i))) : setIndex(Math.max(0, Math.min(segments.length - 1, i)))),
  };
}
