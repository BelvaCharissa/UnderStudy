"use client";

import { getState } from "./store";

/** Short synthesised chimes, so there are no audio files to download. Each note is [frequency, start, length]. */
const TUNES = {
  notify: [[880, 0, 0.16], [1175, 0.14, 0.3]],
  lesson: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.5]],
  course: [[523, 0, 0.16], [523, 0.16, 0.1], [659, 0.28, 0.16], [784, 0.44, 0.16], [1047, 0.6, 0.22], [784, 0.82, 0.12], [1047, 0.94, 0.8], [1319, 0.94, 0.8]],
  ring: [[659, 0, 0.2], [784, 0.2, 0.2], [988, 0.4, 0.35], [659, 0.9, 0.2], [784, 1.1, 0.2], [988, 1.3, 0.35]],
} as const;

export type Tune = keyof typeof TUNES;

let context: AudioContext | null = null;

function play(audio: AudioContext, tune: Tune) {
  for (const [frequency, start, length] of TUNES[tune]) {
    const at = audio.currentTime + start;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = "triangle";
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.16, at + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, at + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + length);
  }
}

/** Plays a chime unless the learner turned sounds off. Browsers stay silent until the first tap, so it waits for one. */
export function playSound(tune: Tune) {
  if (typeof window === "undefined" || !getState().settings.sound) return;
  context ??= new AudioContext();
  const audio = context;
  if (audio.state === "running") return play(audio, tune);
  const onTap = () => audio.resume().then(() => play(audio, tune));
  audio.resume().then(() => {
    if (audio.state !== "running") return;
    window.removeEventListener("pointerdown", onTap);
    play(audio, tune);
  });
  window.addEventListener("pointerdown", onTap, { once: true });
}
