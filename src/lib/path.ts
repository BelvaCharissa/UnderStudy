import type { Material, SessionRecord, Topic, TopicProgress } from "./types";

/** Each topic is a stop on the path with three short lessons; units group three topics. */
export const LESSONS_PER_TOPIC = 3;
export const TOPICS_PER_UNIT = 3;
export const QUESTIONS_PER_LESSON = 4;

export type NodeState = "locked" | "open" | "current" | "done";

export interface TopicNode {
  type: "topic";
  key: string;
  topic: Topic;
  index: number;
  progress: TopicProgress;
  lessonsDone: number;
  state: NodeState;
}

export interface ReviewNode {
  type: "review";
  key: string;
  unit: number;
  topicIds: string[];
  state: NodeState;
}

export interface FinalNode {
  type: "final";
  key: string;
  topicIds: string[];
  state: NodeState;
}

export type PathNode = TopicNode | ReviewNode | FinalNode;

export interface Unit {
  number: number;
  title: string;
  description: string;
  nodes: PathNode[];
}

export function lessonsDone(materialId: string, topicId: string, sessions: SessionRecord[]): number {
  return Math.min(
    LESSONS_PER_TOPIC,
    sessions.filter((s) => s.materialId === materialId && s.kind === "lesson" && s.topicIds.includes(topicId)).length,
  );
}

export function buildPath(material: Material, progress: TopicProgress[], sessions: SessionRecord[]): { units: Unit[]; current: PathNode | null; completed: number; total: number } {
  const byId = new Map(progress.map((p) => [p.topicId, p]));
  const topicNodes: TopicNode[] = material.topics.map((topic, index) => {
    const p = byId.get(topic.id)!;
    const done = lessonsDone(material.id, topic.id, sessions);
    return { type: "topic", key: topic.id, topic, index, progress: p, lessonsDone: done, state: "open" };
  });
  // A topic opens once the one before it has been practised at least once (or this one already has answers).
  topicNodes.forEach((n, i) => {
    const started = n.lessonsDone > 0 || n.progress.attempts > 0;
    const prevStarted = i === 0 || topicNodes[i - 1].lessonsDone > 0 || topicNodes[i - 1].progress.attempts > 0;
    const finished = n.lessonsDone >= LESSONS_PER_TOPIC && n.progress.status !== "weak";
    n.state = finished ? "done" : started || prevStarted ? "open" : "locked";
  });

  const units: Unit[] = [];
  for (let u = 0; u * TOPICS_PER_UNIT < topicNodes.length; u++) {
    const group = topicNodes.slice(u * TOPICS_PER_UNIT, (u + 1) * TOPICS_PER_UNIT);
    const allStarted = group.every((n) => n.lessonsDone > 0 || n.progress.attempts > 0);
    const reviewed = sessions.some(
      (s) => s.materialId === material.id && s.kind === "review" && group.every((g) => s.topicIds.includes(g.topic.id)),
    );
    const review: ReviewNode = {
      type: "review",
      key: `review-${u + 1}`,
      unit: u + 1,
      topicIds: group.map((g) => g.topic.id),
      state: reviewed ? "done" : allStarted ? "open" : "locked",
    };
    units.push({
      number: u + 1,
      title: group[0].topic.title,
      description: group.map((g) => g.topic.title).join(" · "),
      nodes: [...group, review],
    });
  }
  const allStarted = topicNodes.every((n) => n.lessonsDone > 0 || n.progress.attempts > 0);
  const finalDone = sessions.some((s) => s.materialId === material.id && s.kind === "final");
  const final: FinalNode = {
    type: "final",
    key: "final",
    topicIds: material.topics.map((t) => t.id),
    state: finalDone ? "done" : allStarted ? "open" : "locked",
  };
  if (units.length) units[units.length - 1].nodes.push(final);

  const flat = units.flatMap((u) => u.nodes);
  const current = flat.find((n) => n.state === "open") ?? null;
  if (current) current.state = "current";
  const completed = topicNodes.filter((n) => n.state === "done").length;
  return { units, current, completed, total: topicNodes.length };
}

export const readKey = (materialId: string, topicId: string) => `${materialId}:${topicId}`;

/** A new topic is read (or listened to) before it is practised. */
export function needsReading(materialId: string, node: PathNode, readTopics: string[] = []): boolean {
  return node.type === "topic" && node.lessonsDone === 0 && node.progress.attempts === 0 && !readTopics.includes(readKey(materialId, node.topic.id));
}

/** Where a node leads: the reading step for a new topic, otherwise practice. */
export function nodeHref(materialId: string, node: PathNode, readTopics?: string[]): string {
  if (node.type === "topic" && needsReading(materialId, node, readTopics)) return `/listen?id=${materialId}&topic=${node.topic.id}`;
  if (node.type === "topic") return `/practice?id=${materialId}&mode=lesson&topic=${node.topic.id}`;
  if (node.type === "review") return `/practice?id=${materialId}&mode=review&topics=${node.topicIds.join(",")}`;
  return `/practice?id=${materialId}&mode=final`;
}

/** XP a learner can expect from a node (4 answers × ~10 XP + session bonus). */
export function nodeXp(node: PathNode): number {
  return node.type === "topic" ? 50 : node.type === "review" ? 70 : 100;
}
