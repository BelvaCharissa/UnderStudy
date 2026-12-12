"use client";

import Link from "next/link";
import { useState } from "react";
import { useMaterials } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import type { Material } from "@/lib/types";
import { IconPlus } from "./icons";
import { CARD_BG, cx } from "./ui";

/** More books than this get a "See more" button. */
const ROW = 3;

/** The learner's books side by side, the open one first. `href` is where a book leads. */
export function BookTabs({ active, href }: { active: Material; href: (id: string) => string }) {
  const t = useT();
  const materials = useMaterials();
  const [all, setAll] = useState(false);
  return (
    <div className="mb-3 flex items-start gap-2">
      <nav aria-label={t("Your books")} className={cx("flex min-w-0 flex-1 gap-3 px-1 pb-2 pt-1", all ? "flex-wrap" : "overflow-x-auto scrollbar-none")}>
        {[active, ...materials.filter((m) => m.id !== active.id)].map((m) => {
          const on = m.id === active.id;
          return (
            <Link
              key={m.id}
              href={href(m.id)}
              aria-current={on ? "page" : undefined}
              className={cx(
                "flex min-h-15 max-w-64 shrink-0 items-center gap-3 rounded-2xl py-2 pl-3 pr-5 transition active:scale-95",
                on ? cx(CARD_BG[m.color], "text-ink shadow-[var(--shadow-lift)] ring-4 ring-white") : "bg-white text-ink-soft shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:text-ink",
              )}
            >
              <span className={cx("relative h-10 w-8 shrink-0 rounded-l-[3px] rounded-r-lg", on ? "bg-white/75" : CARD_BG[m.color])} aria-hidden="true">
                <span className="absolute inset-y-0 left-0 w-1.5 rounded-l-[3px] bg-ink/20" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[1.0625rem] font-extrabold leading-tight">{m.title}</span>
                <span className="block truncate text-xs font-bold opacity-80">{t("{0} topics", m.topics.length)}</span>
              </span>
            </Link>
          );
        })}
        <Link href="/add" className="flex min-h-15 shrink-0 items-center gap-2 rounded-2xl bg-white/60 px-5 font-bold text-brand transition hover:bg-white active:scale-95">
          <IconPlus size={20} /> {t("Add")}
        </Link>
      </nav>
      {materials.length > ROW && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-1 min-h-15 shrink-0 rounded-2xl bg-white px-4 text-sm font-bold text-brand shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 active:scale-95">
          {all ? t("See less") : t("See more")}
        </button>
      )}
    </div>
  );
}
