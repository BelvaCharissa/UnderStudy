"use client";

import Link from "next/link";
import { useState } from "react";
import { useAllProgress } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { DAY, isDue } from "@/lib/mastery";
import { Loading, PageHeader } from "@/components/shell";
import { Mascot } from "@/components/mascot";
import { Card, LinkButton, ProgressBar, StatusChip, cx } from "@/components/ui";
import { IconCalendar, IconTarget } from "@/components/icons";

function when(ts: number, now: number) {
  const d = Math.round((ts - now) / DAY);
  if (ts <= now) return "Due now";
  if (d <= 1) return "Tomorrow";
  return `In ${d} days`;
}

export function ProgressView() {
  const ready = useStore((s) => s.ready);
  const answers = useStore((s) => s.answers);
  const all = useAllProgress();
  const [now] = useState(() => Date.now());
  if (!ready) return <Loading />;

  const rows = all.flatMap(({ material, progress }) =>
    progress.map((p) => ({ material, p, topic: material.topics.find((t) => t.id === p.topicId)! })),
  );
  const weak = rows.filter((r) => r.p.status === "weak").sort((a, b) => (a.p.score ?? 0) - (b.p.score ?? 0));
  const schedule = rows.filter((r) => r.p.dueAt !== null).sort((a, b) => a.p.dueAt! - b.p.dueAt!);
  const avg = answers.length ? Math.round(answers.reduce((a, x) => a + x.grade.score, 0) / answers.length) : null;
  const strong = rows.filter((r) => r.p.status === "strong").length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-10">
      <PageHeader
        title={weak.length ? `${weak.length} ${weak.length === 1 ? "topic needs" : "topics need"} work` : answers.length ? "No weak topics right now" : "Your progress"}
        subtitle="A topic turns weak after two low scores. Weak topics come back after 1, 3 and 7 days until they stick."
      />

      <div className="mb-6 grid grid-cols-3 gap-3">
        {[
          { label: "Answers", value: answers.length, tone: "bg-sky-soft" },
          { label: "Average score", value: avg ?? "–", tone: "bg-sun-soft" },
          { label: "Strong topics", value: `${strong}/${rows.length}`, tone: "bg-leaf-soft" },
        ].map((s) => (
          <div key={s.label} className={cx("rounded-[var(--radius-card)] p-4", s.tone)}>
            <p className="font-display text-3xl font-bold">{s.value}</p>
            <p className="text-sm font-bold text-ink-soft">{s.label}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <Mascot mood="sleep" size={110} />
          <p className="font-display text-xl font-bold">Nothing to show yet</p>
          <LinkButton href="/add">Add material</LinkButton>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="weak-h" className="min-w-0">
            <h2 id="weak-h" className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
              <IconTarget className="text-cherry-deep" /> Weak topics
            </h2>
            {weak.length === 0 ? (
              <Card className="text-ink-soft">None right now. Answer questions and any topic you struggle with will appear here.</Card>
            ) : (
              <ul className="space-y-3">
                {weak.map(({ material, p, topic }) => (
                  <li key={material.id + topic.id}>
                    <Card className="flex items-center gap-3 p-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold leading-snug">{topic.title}</p>
                        <p className="truncate text-sm text-ink-soft">{material.title}</p>
                        <div className="mt-2">
                          <ProgressBar value={p.score ?? 0} tone="bg-cherry" label={`${topic.title} ${p.score} of 100`} />
                        </div>
                      </div>
                      <LinkButton href={`/practice?id=${material.id}&mode=topic&topic=${topic.id}`} tone="cherry" size="sm">
                        Practise
                      </LinkButton>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="sched-h" className="min-w-0">
            <h2 id="sched-h" className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
              <IconCalendar className="text-grape-deep" /> Review schedule
            </h2>
            {schedule.length === 0 ? (
              <Card className="text-ink-soft">Topics you found hard will be scheduled here for review.</Card>
            ) : (
              <Card className="p-2">
                <ul className="divide-y divide-line">
                  {schedule.map(({ material, p, topic }) => (
                    <li key={material.id + topic.id} className="flex items-center gap-3 px-3 py-3">
                      <span className={cx("w-24 shrink-0 text-sm font-bold", isDue(p, now) ? "text-grape-deep" : "text-ink-soft")}>{when(p.dueAt!, now)}</span>
                      <Link href={`/practice?id=${material.id}&mode=topic&topic=${topic.id}`} className="min-w-0 flex-1 font-semibold hover:underline">
                        {topic.title}
                      </Link>
                      <StatusChip status={p.status} />
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>

          <section className="min-w-0 lg:col-span-2" aria-labelledby="all-h">
            <h2 id="all-h" className="mb-3 font-display text-xl font-bold">
              All topics
            </h2>
            <div className="space-y-4">
              {all.map(({ material, progress }) => (
                <Card key={material.id}>
                  <Link href={`/material?id=${material.id}`} className="font-display text-lg font-bold hover:underline">
                    {material.title}
                  </Link>
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {material.topics.map((t) => {
                      const p = progress.find((x) => x.topicId === t.id)!;
                      return (
                        <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-cream px-3 py-2">
                          <span className="min-w-0 truncate text-sm font-semibold">{t.title}</span>
                          <StatusChip status={p.status} />
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
