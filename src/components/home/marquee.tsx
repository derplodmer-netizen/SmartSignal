/** Two crossing marquee bands with the brand words (pure CSS animation). */
const WORDS = ["SMART SIGNAL", "AUTO TRADING", "SIGNAL TRADING", "BINODEX", "RISK CONTROL"];

function Band({ reverse, tone }: { reverse?: boolean; tone: "blue" | "dark" }) {
  const row = [...WORDS, ...WORDS, ...WORDS];
  return (
    <div
      className={
        tone === "blue"
          ? "border-y border-signal-300/30 bg-gradient-to-r from-signal-600 via-signal-500 to-signal-600 shadow-glow-lg"
          : "border-y border-white/10 bg-ink-850"
      }
    >
      <div className={`flex w-max whitespace-nowrap py-3.5 ${reverse ? "animate-marquee-rev" : "animate-marquee"}`}>
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0" aria-hidden={dup === 1}>
            {row.map((w, i) => (
              <span key={`${dup}-${i}`} className={`mx-6 flex items-center gap-6 font-display text-lg font-extrabold tracking-tight sm:text-xl ${tone === "blue" ? "text-white" : "text-white/35"}`}>
                {w}
                <svg viewBox="0 0 24 24" className={`h-4 w-4 ${tone === "blue" ? "fill-white/80" : "fill-signal-400"}`} aria-hidden>
                  <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
                </svg>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Marquee() {
  return (
    <div className="relative -my-6 overflow-hidden py-14" role="presentation">
      <div className="-rotate-[3deg] scale-[1.04]"><Band tone="blue" /></div>
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 rotate-[2.5deg] scale-[1.04] opacity-90"><Band tone="dark" reverse /></div>
    </div>
  );
}
