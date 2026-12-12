import Image from "next/image";
import { cx } from "./button-class";

export type ArtName =
  | "home"
  | "map"
  | "add"
  | "calendar"
  | "gear"
  | "pdf"
  | "camera"
  | "notes"
  | "globe"
  | "chat"
  | "megaphone"
  | "glasses"
  | "shoe"
  | "shield"
  | "wand"
  | "flame"
  | "bolt"
  | "medal"
  | "phone";

/** Small illustrated icon from the same family as Studdy. Decorative: pair it with a text label. */
export function Art({ name, size = 36, className }: { name: ArtName; size?: number; className?: string }) {
  return <Image src={`/icons/${name}.webp`} alt="" width={size} height={size} quality={90} draggable={false} className={cx("shrink-0 select-none object-contain", className)} />;
}
