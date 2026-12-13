import { api, aiMissing } from "./api";
import { topicsByPage } from "./backup";
import { saveMaterial, uid } from "./store";
import type { CardColor, Material, MaterialKind, Page } from "./types";

export const COLORS: CardColor[] = ["orange", "sky", "leaf", "grape", "bubblegum", "sun"];

/** Splits pages into topics with AI and saves the result as a new material. */
export async function createMaterial(input: {
  title: string;
  kind: MaterialKind;
  pages: Page[];
  language: string;
  count: number;
  source?: string;
  subject?: string;
}): Promise<Material> {
  const pages = input.pages.filter((p) => p.text.trim().length > 0);
  const found = await api
    .topics({ pages, language: input.language, hint: input.title })
    .then((r) => r.data)
    .catch((e) => {
      // The AI is busy: the material still opens, with its topics by page.
      if (!aiMissing(e) || !pages.length) throw e;
      return topicsByPage(pages);
    });
  const material: Material = {
    id: uid("m_"),
    title: input.title.trim() || found.title,
    kind: input.kind,
    source: input.source,
    pages,
    topics: found.topics.map((t, i) => ({ ...t, id: `t${i + 1}` })),
    createdAt: Date.now(),
    color: COLORS[input.count % COLORS.length],
    subject: input.subject,
  };
  await saveMaterial(material);
  return material;
}

export interface Article {
  title: string;
  url: string;
}

const wikipedia = (language: string) => `https://${language}.wikipedia.org`;

export const articleUrl = (title: string, language: string) => `${wikipedia(language)}/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;

/** Looks up Wikipedia articles, so a learner can start from any topic without a file. */
export async function searchArticles(query: string, language: string): Promise<Article[]> {
  const url = `${wikipedia(language)}/w/api.php?${new URLSearchParams({ action: "query", list: "search", srsearch: query, srlimit: "5", format: "json", origin: "*" })}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("We couldn’t search Wikipedia right now. Please try again.");
  const data = (await res.json()) as { query?: { search?: { title: string }[] } };
  return (data.query?.search ?? []).map(({ title }) => ({ title, url: articleUrl(title, language) }));
}
