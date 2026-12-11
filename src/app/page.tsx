"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveMaterial, updateSettings, useStore } from "@/lib/store";
import { sampleMaterial, SAMPLE_ID } from "@/lib/sample";
import { useAllProgress, useDue } from "@/lib/hooks";
import { HeroArt, Mascot } from "@/components/mascot";
import { LanguagePicker, Loading, PageHeader } from "@/components/shell";
import { Button, CARD_BG, Card, LinkButton, ProgressBar, cx, kindLabel } from "@/components/ui";
import {
  IconAlert,
  IconArrowRight,
  IconBook,
  IconCalendar,
  IconCheckCircle,
  IconPlus,
  IconQuote,
  IconShield,
  IconTarget,
} from "@/components/icons";

export default function HomePage() {
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.settings.onboarded);
  if (!ready) return <Loading label="Opening your library" />;
  return onboarded ? <Library /> : <Welcome />;
}

function useOpenSample() {
  const router = useRouter();
  const materials = useStore((s) => s.materials);
  return async () => {
    if (!materials.some((m) => m.id === SAMPLE_ID)) await saveMaterial(sampleMaterial());
    await updateSettings({ onboarded: true });
    router.push(`/material?id=${SAMPLE_ID}`);
  };
}

/* ---------------------------------------------------------------- welcome */

function Welcome() {
  const router = useRouter();
  const openSample = useOpenSample();
  const [busy, setBusy] = useState(false);

  return (
    <div className="bg-dots min-h-dvh">
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-5 py-8 sm:py-14 lg:flex-row lg:items-center">
        <div className="flex-1 animate-rise">
          <div className="mb-6 flex items-center gap-2">
            <Mascot size={48} priority />
            <span className="font-display text-2xl font-bold">Understudy</span>
          </div>
          <h1 className="font-display text-[2.6rem] font-bold leading-[1.05] sm:text-6xl">
            Your material.
            <br />
            Your tutor.
            <br />
            <span className="text-orange-deep">Real understanding.</span>
          </h1>
          <p className="prose-read mt-5 max-w-xl text-lg text-ink-soft">
            Add your notes, slides or a web page. Understudy asks questions that check you really understand, marks your
            answers with quotes from your own material, and keeps bringing back the topics you find hard.
          </p>

          <div className="mt-7 max-w-md">
            <p className="mb-2 text-sm font-bold text-ink-soft">I want questions and feedback in</p>
            <LanguagePicker />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={async () => {
                await updateSettings({ onboarded: true });
                router.push("/add");
              }}
            >
              <IconPlus size={22} /> Add my material
            </Button>
            <Button
              size="lg"
              tone="white"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await openSample();
              }}
            >
              <IconBook size={22} /> Try the sample
            </Button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-soft">
            <IconShield size={18} className="text-leaf-deep" />
            No sign-up. Your material stays in this browser until you delete it.
          </p>
        </div>

        <div className="relative flex-1 animate-pop">
          <WelcomeIllustration />
        </div>
      </div>
    </div>
  );
}

function WelcomeIllustration() {
  return (
    <div className="relative mx-auto max-w-md">
      <div className="absolute inset-6 rounded-full bg-sun-soft" aria-hidden="true" />
      <HeroArt className="relative animate-bob" />
      <Card className="absolute -left-2 bottom-6 w-60 rotate-[-3deg] p-4 sm:-left-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-leaf-soft font-display text-lg font-bold text-leaf-deep">
            85
          </div>
          <div className="text-sm leading-snug">
            <p className="flex items-center gap-1 font-bold text-leaf-deep">
              <IconCheckCircle size={15} /> Explained the trade-off
            </p>
            <p className="flex items-center gap-1 font-bold text-cherry-deep">
              <IconAlert size={15} /> Missing: recall is 0%
            </p>
          </div>
        </div>
      </Card>
      <Card className="absolute -right-2 top-2 w-52 rotate-[3deg] bg-sun-soft p-3 sm:-right-6">
        <p className="flex gap-2 text-xs">
          <IconQuote size={18} className="shrink-0 text-orange-deep" />
          <span>
            “Its recall for fraud is 0 / 5 = 0%.” <b className="whitespace-nowrap">p. 17</b>
          </span>
        </p>
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------------- library */

function Library() {
  const all = useAllProgress();
  const due = useDue();
  const openSample = useOpenSample();
  const weakCount = all.reduce((a, x) => a + x.progress.filter((p) => p.status === "weak").length, 0);
  const answered = useStore((s) => s.answers.length);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-10">
      <PageHeader
        title={answered ? "Ready for another round?" : "Let's start learning"}
        subtitle={
          all.length
            ? `${all.length} ${all.length === 1 ? "material" : "materials"} in your library`
            : "Add something you're studying and Understudy turns it into practice."
        }
        action={
          <LinkButton href="/add" className="hidden sm:inline-flex">
            <IconPlus size={20} /> Add material
          </LinkButton>
        }
      />

      {(due.length > 0 || weakCount > 0) && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          {due.length > 0 && (
            <Card className="flex items-center gap-4 bg-grape-soft">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-grape text-white">
                <IconCalendar size={28} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold">
                  {due.length} {due.length === 1 ? "topic is" : "topics are"} due today
                </p>
                <p className="truncate text-sm text-ink-soft">{due.map((d) => d.topic.title).join(", ")}</p>
              </div>
              <LinkButton href={`/practice?id=${due[0].material.id}&mode=due`} tone="grape" size="sm">
                Review
              </LinkButton>
            </Card>
          )}
          {weakCount > 0 && (
            <Card className="flex items-center gap-4 bg-cherry-soft">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cherry text-ink">
                <IconTarget size={28} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold">
                  {weakCount} weak {weakCount === 1 ? "topic" : "topics"}
                </p>
                <p className="text-sm text-ink-soft">Practise them while they are fresh.</p>
              </div>
              <LinkButton href="/progress" tone="white" size="sm">
                See them
              </LinkButton>
            </Card>
          )}
        </div>
      )}

      {all.length === 0 ? (
        <Card className="flex flex-col items-center gap-4 py-12 text-center">
          <Mascot mood="sleep" size={110} />
          <p className="font-display text-2xl font-bold">Your library is empty</p>
          <p className="max-w-sm text-ink-soft">Add a PDF, paste your notes or bring in a web page. Or try the sample lecture first.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton href="/add">
              <IconPlus size={20} /> Add material
            </LinkButton>
            <Button tone="white" onClick={openSample}>
              <IconBook size={20} /> Try the sample
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {all.map(({ material, progress }) => {
            const strong = progress.filter((p) => p.status === "strong").length;
            const weak = progress.filter((p) => p.status === "weak").length;
            const started = progress.filter((p) => p.status !== "new").length;
            const pct = progress.length ? (strong / progress.length) * 100 : 0;
            return (
              <Link
                key={material.id}
                href={`/material?id=${material.id}`}
                className="group overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-soft)] transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]"
              >
                <div className={cx("relative h-28 overflow-hidden", CARD_BG[material.color])}>
                  <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/25" aria-hidden="true" />
                  <div className="absolute bottom-3 left-4 rounded-xl bg-white/90 px-2.5 py-1 text-xs font-bold">
                    {kindLabel(material.kind)} · {material.pages.length} {material.kind === "pdf" || material.kind === "sample" ? (material.pages.length === 1 ? "page" : "pages") : material.pages.length === 1 ? "section" : "sections"}
                  </div>
                  <Mascot
                    mood={weak ? "hmm" : strong === progress.length && strong > 0 ? "cheer" : "happy"}
                    size={84}
                    className="absolute -bottom-3 right-3 transition group-hover:-translate-y-1"
                  />
                </div>
                <div className="p-5">
                  <h2 className="line-clamp-2 font-display text-xl font-bold leading-snug">{material.title}</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    {material.topics.length} topics · {started ? `${strong} strong` : "not started"}
                    {weak ? ` · ${weak} weak` : ""}
                  </p>
                  <div className="mt-4">
                    <ProgressBar value={pct} tone="bg-leaf" label={`${Math.round(pct)}% of topics strong`} />
                  </div>
                  <p className="mt-4 flex items-center gap-1 font-display font-semibold text-orange-deep">
                    {started ? "Continue" : "Start"} <IconArrowRight size={18} />
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
