import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Smart Signal">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl border border-signal/25 bg-ink-850 shadow-glow">
        <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
          <path d="M5 22 L12 15 L17 19 L27 8" fill="none" stroke="#3d7bff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="27" cy="8" r="2.8" fill="#3d7bff" />
        </svg>
      </span>
      <span className="text-[15px] font-bold tracking-tight text-white">
        Smart<span className="text-signal">Signal</span>
      </span>
    </Link>
  );
}

export function Avatar({ name, hue, src, size = 36 }: { name: string; hue?: number; src?: string | null; size?: number }) {
  const initials = name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "SS";
  const h = hue ?? [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full text-xs font-bold text-white"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${h} 60% 40%), hsl(${(h + 40) % 360} 70% 25%))` }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
