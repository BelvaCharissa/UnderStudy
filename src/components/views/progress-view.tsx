"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useMaterial, useProgress, useSuggestedMaterial } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { bookAnswers, reasonFor, recentMixUps, reportMarkdown } from "@/lib/report";
import { computeProgress, DAY } from "@/lib/mastery";
import { useStore } from "@/lib/store";
import type { AnswerRecord, Material } from "@/lib/types";
import { BookTabs } from "@/components/book-tabs";
import { MixUps } from "@/components/feedback";
import { IconDownload, IconTarget } from "@/components/icons";
import { Mascot } from "@/components/mascot";
import { Loading, PageHeader } from "@/components/shell";
import { Button, Card, LinkButton, StatusChip } from "@/components/ui";

/** Two weeks of made-up scores, so a learner can see what this screen becomes. Never saved. */
function exampleAnswers(material: Material): AnswerRecord[] {
  const scores = [35, 60, 42, 55, 30, 70, 48, 82, 64, 88, 72, 90, 58, 94, 85, 91];
  const citation = { page: material.topics[0]?.pageStart ?? 1, quote: "", verified: false };
  const now = Date.now();
  return scores.map((score, i) => ({
    id: `example${i}`,
    materialId: material.id,
    topicId: material.topics[i % Math.min(4, material.topics.length)].id,
    questionId: `example${i}`,
    question: "",
    type: "why",
    answer: "",
    grade: { score, right: [], missing: [], notCovered: [], explanation: "", citation },
    at: now - (scores.length - i) * DAY,
  }));
}

/** How far the learner has come with one book: scores over time, every topic with its reason, and a report to keep. */
export function ProgressView() {
  const t = useT();
  const id = useSearchParams().get("id");
  const ready = useStore((s) => s.ready);
  const named = useMaterial(id);
  const suggested = useSuggestedMaterial();
  const material = named ?? (id ? undefined : suggested);
  const own = useProgress(material);
  const saved = useStore((s) => s.answers);
  const [example, setExample] = useState(false);
  const all = useMemo(() => (example && material ? exampleAnswers(material) : saved), [example, material, saved]);
  const progress = useMemo(() => (example && material ? computeProgress(material.id, material.topics.map((x) => x.id), all) : own), [example, material, all, own]);
  const answers = useMemo(() => (material ? bookAnswers(material, all) : []), [material, all]);

  if (!ready) return <Loading />;
  if (!material)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-20 text-center">
        <Mascot pose="dizzy" size={150} />
        <h1 className="t-title">{t("We can’t find that material")}</h1>
        <LinkButton href="/home">{t("Back home")}</LinkButton>
      </div>
    );

  const mixUps = recentMixUps(answers);
  const weak = progress.filter((p) => p.status === "weak");

  function download() {
    const url = URL.createObjectURL(new Blob([reportMarkdown(material!, progress, all, t)], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `understudy-${material!.title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 50) || "report"}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-5 sm:px-8 lg:py-8">
      <BookTabs active={material} href={(x) => `/progress?id=${x}`} />
      <PageHeader
        title={t("Your progress")}
        subtitle={material.title}
        action={
          <Button onClick={download} disabled={!answers.length || example}>
            <IconDownload size={20} /> {t("Download my report")}
          </Button>
        }
      />

      {example && (
        <p role="status" className="mb-4 flex flex-wrap items-center gap-x-3 rounded-2xl bg-sun px-4 py-2 font-bold">
          {t("Example only, your own progress hasn’t changed.")}
          <button onClick={() => setExample(false)} className="min-h-9 underline">
            {t("Back to my progress")}
          </button>
        </p>
      )}

      {answers.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <Mascot pose="stones" size={170} />
          <p className="t-title">{t("Nothing to show yet")}</p>
          <p className="text-ink-soft">{t("Answer your first question and your progress appears here.")}</p>
          <LinkButton href={`/practice?id=${material.id}&mode=all`}>{t("Start practising")}</LinkButton>
          <Button tone="ghost" onClick={() => setExample(true)}>
            {t("See an example")}
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <h2 className="t-head">{t("Scores over time")}</h2>
            <ScoreChart answers={answers} />
          </Card>

          <Card>
            <h2 className="t-head">{t("Topics")}</h2>
            <ul className="mt-2 divide-y divide-line">
              {progress.map((p) => (
                <li key={p.topicId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-bold leading-snug">{material.topics.find((x) => x.id === p.topicId)?.title}</p>
                    <p className="text-sm text-ink-soft">{reasonFor(p, answers.filter((a) => a.topicId === p.topicId).map((a) => a.grade.score), t)}</p>
                  </div>
                  <StatusChip status={p.status} />
                </li>
              ))}
            </ul>
            {weak.length > 0 && !example && (
              <LinkButton href={`/practice?id=${material.id}&mode=weak`} tone="cherry" className="mt-3">
                <IconTarget size={20} /> {t("Practise weak topics ({0})", weak.length)}
              </LinkButton>
            )}
          </Card>

          <MixUps items={mixUps.map((m) => m.mixUp)} material={material} />
        </div>
      )}
    </div>
  );
}

const H = 200;
const PAD = { left: 34, right: 14, top: 12, bottom: 12 };

/** The last 30 scores as a line, with the levels for weak and strong drawn in. */
function ScoreChart({ answers }: { answers: AnswerRecord[] }) {
  const t = useT();
  const last = answers.slice(-30);
  const y = (score: number) => PAD.top + (1 - score / 100) * (H - PAD.top - PAD.bottom);
  const average = (xs: AnswerRecord[]) => Math.round(xs.reduce((sum, a) => sum + a.grade.score, 0) / xs.length);
  const half = Math.floor(last.length / 2);
  const before = half >= 2 ? average(last.slice(0, half)) : null;
  const now = half >= 2 ? average(last.slice(half)) : null;
  const summary =
    before === null || now === null
      ? t("Answer a few more questions to see where your scores are heading.")
      : now > before + 3
        ? t("Going up: from an average of {0} to {1}.", before, now)
        : now < before - 3
          ? t("Going down: from an average of {0} to {1}. Time for a review.", before, now)
          : t("Steady at an average of {0}.", now);
  const chart = (width: number, show: string) => {
    const x = (i: number) => PAD.left + (last.length === 1 ? 0.5 : i / (last.length - 1)) * (width - PAD.left - PAD.right);
    return (
      <svg viewBox={`0 0 ${width} ${H}`} className={`mt-3 w-full ${show}`} role="img" aria-label={t("Your last {0} scores: {1}", last.length, last.map((a) => a.grade.score).join(", "))}>
        {[0, 50, 80, 100].map((s) => (
          <g key={s}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(s)} y2={y(s)} stroke="var(--color-line)" strokeWidth="1.5" strokeDasharray={s === 50 || s === 80 ? "5 5" : undefined} />
            <text x={PAD.left - 8} y={y(s) + 4.5} textAnchor="end" fontSize="13" fontWeight="700" fill="var(--color-ink-soft)">
              {s}
            </text>
          </g>
        ))}
        {last.length > 1 && <polyline points={last.map((a, i) => `${x(i)},${y(a.grade.score)}`).join(" ")} fill="none" stroke="var(--color-brand)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        {last.map((a, i) => (
          <circle key={a.id} cx={x(i)} cy={y(a.grade.score)} r="6" stroke="#fff" strokeWidth="2" fill="var(--color-brand)">
            <title>{`${new Date(a.at).toLocaleDateString(t.locale, { day: "numeric", month: "short" })}: ${a.grade.score}/100`}</title>
          </circle>
        ))}
      </svg>
    );
  };
  return (
    <>
      <p className="text-sm text-ink-soft">{summary}</p>
      {/* drawn at two widths, so the numbers stay readable on a phone */}
      {chart(330, "sm:hidden")}
      {chart(640, "max-sm:hidden")}
      <p className="mt-1 text-xs font-bold text-ink-soft">{t("Below 50 is weak, 80 and up is strong.")}</p>
    </>
  );
}
