export interface Language {
  code: string;
  /** English name, also passed to the model */
  name: string;
  /** Name in the language itself */
  native: string;
  speech: string;
}

/** Questions, feedback and tutor answers can be in any of these languages and Hindi too. */
export const LANGUAGES: Language[] = [
  { code: "en", name: "English", native: "English", speech: "en-US" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", speech: "id-ID" },
  { code: "hi", name: "Hindi", native: "हिन्दी", speech: "hi-IN" },
];

export function getLanguage(code: string): Language {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function guessBrowserLanguage(): string {
  if (typeof navigator === "undefined") return "en";
  const tag = (navigator.language || "en").slice(0, 2).toLowerCase();
  return LANGUAGES.some((l) => l.code === tag) ? tag : "en";
}

/** The "not covered" sentence in each language, so it is exact and recognisable. */
export const NOT_COVERED: Record<string, string> = {
  en: "This isn't covered in your material.",
  id: "Ini tidak dibahas di materimu.",
  hi: "यह आपकी सामग्री में शामिल नहीं है।",
};
