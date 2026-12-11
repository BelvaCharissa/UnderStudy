export interface Language {
  code: string;
  /** English name, also passed to the model */
  name: string;
  /** Name in the language itself */
  native: string;
  speech: string;
}

export const LANGUAGES: Language[] = [
  { code: "en", name: "English", native: "English", speech: "en-US" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", speech: "id-ID" },
  { code: "hi", name: "Hindi", native: "हिन्दी", speech: "hi-IN" },
  { code: "es", name: "Spanish", native: "Español", speech: "es-ES" },
  { code: "fr", name: "French", native: "Français", speech: "fr-FR" },
  { code: "pt", name: "Portuguese", native: "Português", speech: "pt-BR" },
  { code: "ar", name: "Arabic", native: "العربية", speech: "ar-SA" },
  { code: "zh", name: "Chinese (Simplified)", native: "简体中文", speech: "zh-CN" },
  { code: "ja", name: "Japanese", native: "日本語", speech: "ja-JP" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu", speech: "ms-MY" },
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
  es: "Esto no aparece en tu material.",
  fr: "Ce n'est pas abordé dans ton support.",
  pt: "Isso não está no seu material.",
  ar: "هذا غير موجود في المادة الخاصة بك.",
  zh: "你的资料中没有涉及这一点。",
  ja: "これはあなたの資料には含まれていません。",
  ms: "Ini tidak dibincangkan dalam bahan anda.",
};
