"use client";

import type { Locale } from "@/lib/i18n/config";

/** Official (non-OTC) currency pair: live TradingView chart (official embed widget). */
export function TradingViewChart({ symbol, locale }: { symbol: string; locale: Locale }) {
  const tvLocale = { ru: "ru", en: "en", tr: "tr", pt: "br", es: "es", fr: "fr" }[locale];
  const params = new URLSearchParams({
    frameElementId: "ss_tv",
    symbol,
    interval: "1",
    theme: "dark",
    style: "1",
    timezone: "Etc/UTC",
    locale: tvLocale,
    toolbarbg: "0b0f17",
    hidesidetoolbar: "1",
    symboledit: "0",
    saveimage: "0",
    withdateranges: "0",
  });
  return (
    <iframe
      key={symbol}
      title={`TradingView ${symbol}`}
      src={`https://s.tradingview.com/widgetembed/?${params.toString()}`}
      className="h-full w-full rounded-xl border-0"
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      sandbox="allow-scripts allow-same-origin allow-popups"
    />
  );
}

/** OTC pairs (no public chart exists): animated trading bot working on a laptop. */
export function TradingBot({ caption, price, otc }: { caption?: string; price?: string; otc?: { label: string; hint: string } }) {
  return (
    <div className="relative grid h-full place-items-center overflow-hidden rounded-xl">
      {otc && (
        <div className="absolute inset-x-3 top-3 z-10 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2">
          <span className="shrink-0 rounded-md bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold text-ink-950">OTC</span>
          <span className="text-xs leading-snug text-amber-100">
            <span className="font-semibold">{otc.label}</span> {otc.hint}
          </span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_60%,rgba(61,123,255,0.18),transparent_60%)]" />
      <svg viewBox="0 0 320 220" className="relative h-full max-h-60 w-auto" role="img" aria-label={caption ?? "Trading bot"}>
        <defs>
          <linearGradient id="botBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c3c66" />
            <stop offset="100%" stopColor="#141c33" />
          </linearGradient>
          <linearGradient id="botScreen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0c1630" />
            <stop offset="100%" stopColor="#060b18" />
          </linearGradient>
          <linearGradient id="lid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c9d3e8" />
            <stop offset="100%" stopColor="#8794b0" />
          </linearGradient>
        </defs>

        <g className="bot-float">
          {/* antenna */}
          <line x1="160" y1="28" x2="160" y2="12" stroke="#5f79b8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="160" cy="10" r="5" fill="#3d7bff" className="bot-antenna" />
          {/* head */}
          <rect x="118" y="28" width="84" height="58" rx="18" fill="url(#botBody)" stroke="#3d5a9e" strokeWidth="2" />
          <rect x="128" y="40" width="64" height="34" rx="11" fill="url(#botScreen)" />
          <g className="bot-eyes">
            <rect x="141" y="50" width="10" height="13" rx="5" fill="#5ea0ff" />
            <rect x="169" y="50" width="10" height="13" rx="5" fill="#5ea0ff" />
          </g>
          <circle cx="114" cy="57" r="5" fill="#2c3c66" />
          <circle cx="206" cy="57" r="5" fill="#2c3c66" />
          {/* body */}
          <rect x="124" y="90" width="72" height="56" rx="16" fill="url(#botBody)" stroke="#3d5a9e" strokeWidth="2" />
          <circle cx="160" cy="112" r="6" fill="#22e39a" className="bot-core" />
          {/* arms reaching to the keyboard */}
          <path d="M126 104 Q 102 128 116 156" stroke="#3d5a9e" strokeWidth="9" fill="none" strokeLinecap="round" className="bot-arm-l" />
          <path d="M194 104 Q 218 128 204 156" stroke="#3d5a9e" strokeWidth="9" fill="none" strokeLinecap="round" className="bot-arm-r" />
        </g>

        {/* laptop */}
        <g>
          <path d="M70 160 L250 160 L268 186 L52 186 Z" fill="#9aa6c1" />
          <rect x="52" y="186" width="216" height="6" rx="3" fill="#6d7894" />
          <path d="M80 165 L240 165 L248 178 L72 178 Z" fill="#7f8aa6" opacity="0.6" />
        </g>
        {/* laptop screen facing the viewer, with a live-looking chart */}
        <g transform="translate(96 118)">
          <rect x="0" y="0" width="128" height="44" rx="5" fill="url(#lid)" />
          <rect x="4" y="4" width="120" height="36" rx="3" fill="#070d1c" />
          <g className="bot-candles">
            {[
              [10, 18, 10, "#22e39a"], [20, 14, 12, "#22e39a"], [30, 20, 8, "#ff4d6a"], [40, 12, 14, "#22e39a"], [50, 16, 9, "#ff4d6a"],
              [60, 10, 15, "#22e39a"], [70, 13, 10, "#22e39a"], [80, 19, 7, "#ff4d6a"], [90, 11, 13, "#22e39a"], [100, 9, 15, "#22e39a"], [110, 14, 9, "#ff4d6a"],
            ].map(([x, y, h, c], i) => (
              <g key={i} style={{ animationDelay: `${i * 0.18}s` }} className="bot-candle">
                <line x1={Number(x) + 2} y1={Number(y) - 3} x2={Number(x) + 2} y2={Number(y) + Number(h) + 3} stroke={String(c)} strokeWidth="1" />
                <rect x={Number(x)} y={Number(y)} width="4" height={Number(h)} fill={String(c)} rx="1" />
              </g>
            ))}
          </g>
        </g>
      </svg>
      {(caption || price) && (
        <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-3 text-xs">
          {caption && <span className="text-muted">{caption}</span>}
          {price && <span className="font-mono text-sm font-semibold text-white">{price}</span>}
        </div>
      )}
    </div>
  );
}
