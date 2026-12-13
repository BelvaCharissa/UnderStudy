export type MaterialKind = "pdf" | "text" | "web" | "photo" | "sample";

export interface Page {
  /** 1-based page (PDF) or section (text/web) number */
  n: number;
  text: string;
}

export interface Topic {
  id: string;
  title: string;
  summary: string;
  pageStart: number;
  pageEnd: number;
}

export interface Material {
  id: string;
  title: string;
  kind: MaterialKind;
  source?: string;
  pages: Page[];
  topics: Topic[];
  createdAt: number;
  color: CardColor;
  subject?: string;
  /** title and topics in other interface languages, by language code; quotes and pages are never translated */
  translations?: Record<string, { title: string; topics: { title: string; summary: string }[] }>;
  /** set on translated copies only: the title before translation */
  originalTitle?: string;
}

export type CardColor = "orange" | "sky" | "leaf" | "grape" | "bubblegum" | "sun";

export const QUESTION_TYPES = ["why", "what_if", "explain", "spot_mistake", "apply"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  why: "Why",
  what_if: "What would happen if",
  explain: "Explain in your own words",
  spot_mistake: "Spot the mistake",
  apply: "Apply it",
};

export type Difficulty = "easy" | "medium" | "hard";

export interface Citation {
  page: number;
  quote: string;
  /** true when the quote was found verbatim (or nearly) in the material */
  verified: boolean;
}

export interface Question {
  id: string;
  materialId: string;
  topicId: string;
  type: QuestionType;
  difficulty: Difficulty;
  language: string;
  prompt: string;
  referenceAnswer: string;
  rubric: string[];
  citation: Citation;
}

/** Something the learner said that the material contradicts, with the line that proves it. */
export interface MixUp {
  said: string;
  material: string;
  citation: Citation;
}

export interface Grade {
  score: number;
  right: string[];
  missing: string[];
  /** the line of the material behind each point, in the same order; null when no line could be checked */
  proof?: { right: (Citation | null)[]; missing: (Citation | null)[] };
  /** absent on answers marked before mix-ups were listed separately */
  mixedUp?: MixUp[];
  notCovered: string[];
  explanation: string;
  citation: Citation;
  /** set when the learner asked for a second look at the mark */
  secondLook?: { from: number; note: string };
  /** the learner ticked the key points because the AI was not available */
  selfMarked?: boolean;
}

export interface AnswerRecord {
  id: string;
  materialId: string;
  topicId: string;
  questionId: string;
  question: string;
  type: QuestionType;
  answer: string;
  grade: Grade;
  at: number;
}

export type TopicStatus = "new" | "weak" | "learning" | "strong";

export interface TopicProgress {
  topicId: string;
  materialId: string;
  score: number | null;
  status: TopicStatus;
  attempts: number;
  everWeak: boolean;
  /** spaced repetition */
  intervalDays: number | null;
  dueAt: number | null;
  lastAt: number | null;
}

/** One line of a "Studdy calls" conversation. */
export interface CallLine {
  by: "studdy" | "learner";
  text: string;
}

/** What Studdy says next in a call, and how well the last answer was understood. */
export interface CallReply {
  say: string;
  understood: "yes" | "partly" | "no" | null;
}

/** Studdy's explanation with one planted mistake, for "Teach Studdy". */
export interface Slip {
  lines: string[];
  /** index of the wrong line */
  wrongLine: number;
  correction: string;
  citation: Citation;
}

/** A missed idea, explained again in a different way. */
export interface Retelling {
  text: string;
  citation: Citation;
}

/** One idea asked twice: in a setting the learner knows from the material, and in a new one. */
export interface Twist {
  idea: string;
  cases: { prompt: string; referenceAnswer: string; rubric: string[]; citation: Citation }[];
}

export interface TutorReply {
  covered: boolean;
  answer: string;
  citations: Citation[];
  nearbyTopics: string[];
}

export interface Settings {
  language: string;
  dyslexia: boolean;
  textScale: 1 | 1.15 | 1.3;
  reduceMotion: boolean;
  readAloud: boolean;
  /** chimes for notifications and finished lessons */
  sound: boolean;
}

export interface Exam {
  id: string;
  title: string;
  /** YYYY-MM-DD, local date */
  date: string;
  materialId?: string;
}

export interface Profile {
  name: string;
  /** XP target per day */
  goalXp: 20 | 50 | 100;
  exams: Exam[];
  onboarded: boolean;
  createdAt: number;
  lastMaterialId?: string;
  /** the guided tour has been seen */
  tourDone?: boolean;
  /** "materialId:topicId" for every topic the learner has read or listened to */
  readTopics?: string[];
}

/** A finished practice session (one lesson on the path). */
export interface SessionRecord {
  id: string;
  materialId: string;
  /** topic ids practised; one id for a topic lesson, several for a unit review */
  topicIds: string[];
  kind: "lesson" | "review" | "weak" | "due" | "final";
  answers: number;
  averageScore: number;
  xp: number;
  at: number;
}

/** Shape returned by every AI route */
export interface AiEnvelope<T> {
  data: T;
  demo: boolean;
  model?: string;
}
