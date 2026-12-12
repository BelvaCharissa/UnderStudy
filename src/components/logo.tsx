import Image from "next/image";
import Link from "next/link";

/** Pixel size of the wordmark file. */
const WORDMARK = { width: 669, height: 195 };

/** App icon and wordmark, used the same way in every header. */
export function Logo({ href = "/", size = 40, className = "", hideName = false }: { href?: string; size?: number; className?: string; hideName?: boolean }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Understudy">
      <Image src="/brand/logo.webp" alt="" width={size} height={size} priority className="shadow-[var(--shadow-soft)]" style={{ borderRadius: size * 0.23, width: size, height: size }} />
      {!hideName && <Image src="/brand/wordmark.webp" alt="" width={WORDMARK.width} height={WORDMARK.height} priority style={{ height: size * 0.95, width: "auto" }} />}
    </Link>
  );
}
