import Image from "next/image";
import Link from "next/link";

/** App icon and wordmark, used the same way in every header. */
export function Logo({ href = "/", size = 40, className = "", hideName = false }: { href?: string; size?: number; className?: string; hideName?: boolean }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Understudy">
      <Image src="/brand/logo.webp" alt="" width={size} height={size} priority className="shadow-[var(--shadow-soft)]" style={{ borderRadius: size * 0.23, width: size, height: size }} />
      {!hideName && <span className="t-title text-ink">Understudy</span>}
    </Link>
  );
}
