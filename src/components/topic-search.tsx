"use client";

import { useState } from "react";
import { searchArticles, type Article } from "@/lib/library";
import { useStore } from "@/lib/store";
import { IconArrowRight, IconGlobe } from "./icons";
import { Button, Spinner } from "./ui";
import { useT } from "@/lib/i18n";

/** Search box for any subject. Results are Wikipedia articles; the parent decides what to do with the pick. */
export function TopicSearch({ onPick, busy, suggestions = ["Cell biology", "World War II", "Photosynthesis", "Inflation"] }: { onPick: (a: Article) => void; busy?: boolean; suggestions?: string[] }) {
  const t = useT();
  const language = useStore((s) => s.settings.language);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Article[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(q: string) {
    if (!q.trim()) return;
    setQuery(q);
    setSearching(true);
    setError(null);
    try {
      setResults(await searchArticles(q.trim(), language));
    } catch (e) {
      setResults(null);
      setError(t((e as Error).message));
    } finally {
      setSearching(false);
    }
  }

  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search(query);
        }}
      >
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Any topic, e.g. cell biology")} aria-label={t("Topic to look up")} className="field h-12 min-w-0 flex-1 px-4" />
        <Button type="submit" disabled={searching || busy || !query.trim()}>
          {searching ? <Spinner /> : t("Search")}
        </Button>
      </form>
      {!results && (
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button key={s} type="button" disabled={busy} onClick={() => search(s)} className="min-h-10 rounded-full bg-sky-soft px-4 text-sm font-bold text-sky-deep transition hover:bg-sky/30 active:scale-95">
              {s}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 font-bold text-cherry-deep">
          {error}
        </p>
      )}
      {results && (
        <ul className="mt-3 divide-y divide-line" aria-live="polite">
          {results.length === 0 && <li className="py-3 text-ink-soft">{t("No article found. Try another word.")}</li>}
          {results.map((r) => (
            <li key={r.url}>
              <button type="button" disabled={busy} onClick={() => onPick(r)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left font-bold transition hover:text-brand active:scale-[0.98] disabled:opacity-50">
                <IconGlobe size={20} className="shrink-0 text-sky-deep" />
                <span className="flex-1">{r.title}</span>
                <IconArrowRight size={18} className="shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
