import Link from "next/link";
import type { CardColor } from "@/lib/types";
import { IconCheck } from "./icons";
import { cx } from "./button-class";

const COVER: Record<CardColor, string> = {
  orange: "bg-[#ff9a45]",
  sky: "bg-[#6cc4fa]",
  leaf: "bg-[#7bd690]",
  grape: "bg-[#bba4ff]",
  bubblegum: "bg-[#ff9fd6]",
  sun: "bg-[#ffd149]",
};

interface BookProps {
  color: CardColor;
  subject: string;
  title: string;
  note: string;
  /** 0 to 1; draws the bookmark bar */
  progress?: number;
  tag?: string;
  selected?: boolean;
}

/** A material drawn as a book: spine on the left, page edge on the right. */
function Cover({ color, subject, title, note, progress, tag, selected }: BookProps) {
  return (
    <>
      <span className="absolute inset-y-1 -right-1.5 w-3 rounded-r-lg bg-[repeating-linear-gradient(90deg,#fffaf0_0_2px,#e9dcc3_2px_3px)]" aria-hidden="true" />
      <span className={cx("absolute inset-0 rounded-l-md rounded-r-xl shadow-[var(--shadow-soft)]", COVER[color])} aria-hidden="true">
        <span className="absolute inset-y-0 left-0 w-3 rounded-l-md bg-black/15" />
      </span>
      <span className="relative flex h-full flex-col p-3 pl-5 text-left text-ink">
        <span className="text-xs font-bold opacity-80">{subject}</span>
        <span className="mt-1 line-clamp-4 font-display text-base font-extrabold leading-tight">{title}</span>
        <span className="mt-auto text-xs font-bold">{note}</span>
        {progress !== undefined && (
          <span className="mt-1 h-2 overflow-hidden rounded-full bg-white/55">
            <span className="block h-full rounded-full bg-ink" style={{ width: `${progress * 100}%` }} />
          </span>
        )}
      </span>
      {tag && <span className="absolute -right-3 -top-3 rounded-full bg-cherry-deep px-2.5 py-1 text-xs font-bold text-white shadow">{tag}</span>}
      {selected && (
        <span className="absolute -right-3 -top-3 flex h-9 w-9 animate-pop items-center justify-center rounded-full border-[3px] border-white bg-leaf-deep text-white">
          <IconCheck size={18} />
        </span>
      )}
    </>
  );
}

const SHAPE = "relative block aspect-[3/4] w-32 transition duration-200 hover:-translate-y-2 hover:-rotate-2 active:scale-95 sm:w-36";

export function Book({ href, ...book }: BookProps & { href: string }) {
  return (
    <Link href={href} className={SHAPE}>
      <Cover {...book} />
    </Link>
  );
}

export function BookButton({ onClick, disabled, ...book }: BookProps & { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={book.selected} className={cx(SHAPE, book.selected ? "-translate-y-2" : "opacity-90")}>
      <Cover {...book} />
    </button>
  );
}
