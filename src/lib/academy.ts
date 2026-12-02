export const LESSON_KEYS = [
  "basics",
  "binodex",
  "signals",
  "auto",
  "signalTrading",
  "pairs",
  "expiry",
  "money",
  "risk",
  "mistakes",
] as const;
export type LessonKey = (typeof LESSON_KEYS)[number];

/** Extracts a YouTube video id; returns null for non-YouTube URLs. */
export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return /^[\w-]{11}$/.test(u.pathname.slice(1)) ? u.pathname.slice(1) : null;
    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = u.searchParams.get("v") ?? u.pathname.split("/").filter(Boolean)[1] ?? "";
      return /^[\w-]{11}$/.test(v) ? v : null;
    }
    return null;
  } catch {
    return null;
  }
}
