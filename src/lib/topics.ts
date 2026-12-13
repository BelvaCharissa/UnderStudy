import type { Material, Page, Topic, TopicProgress } from "./types";

const HELP_FIRST = { weak: 0, learning: 1, strong: 2, new: 3 };

/** The topic named in the link, or the one that needs the most help. */
export function pickTopic(material: Material, progress: TopicProgress[], id: string | null): Topic {
  const weakest = [...progress].sort((a, b) => HELP_FIRST[a.status] - HELP_FIRST[b.status])[0];
  const find = (wanted?: string | null) => material.topics.find((topic) => topic.id === wanted);
  return find(id) ?? find(weakest?.topicId) ?? material.topics[0];
}

/** The pages of the topic with this id. */
export function pickPages(material: Material, topicId: string): Page[] {
  return topicPages(material, material.topics.find((x) => x.id === topicId) ?? material.topics[0]);
}

/** The pages a topic is about, so only the needed text is sent to the AI. */
export function topicPages(material: Material, topic: Topic): Page[] {
  const pages = material.pages.filter((p) => p.n >= topic.pageStart && p.n <= topic.pageEnd && p.text.trim());
  return pages.length ? pages : material.pages.slice(0, 3);
}
