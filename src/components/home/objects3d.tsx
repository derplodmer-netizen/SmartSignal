/**
 * Original glossy "3D" illustrations drawn in SVG (no external assets).
 * Electric-blue plastic look: light top faces, deep sides, specular highlights, soft glow.
 */
import { useId } from "react";

function useIds(n: number) {
  const base = useId().replace(/:/g, "");
  return Array.from({ length: n }, (_, i) => `${base}-${i}`);
}

export function Coin3D({ glyph = "$", size = 120, className }: { glyph?: string; size?: number; className?: string }) {
  const [face, rim, hi, glow] = useIds(4);
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden>
      <defs>
        <radialGradient id={face} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#b9cdff" />
          <stop offset="35%" stopColor="#4d82ff" />
          <stop offset="100%" stopColor="#1539a8" />
        </radialGradient>
        <linearGradient id={rim} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1c4fe0" />
          <stop offset="100%" stopColor="#0a1633" />
        </linearGradient>
        <radialGradient id={hi} cx="30%" cy="25%" r="35%">
          <stop offset="0%" stopColor="#fff" stopOpacity=".85" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>
      <ellipse cx="60" cy="64" rx="44" ry="44" fill="#2f6bff" opacity=".45" filter={`url(#${glow})`} />
      <ellipse cx="64" cy="64" rx="44" ry="46" fill={`url(#${rim})`} />
      <circle cx="58" cy="58" r="44" fill={`url(#${face})`} />
      <circle cx="58" cy="58" r="34" fill="none" stroke="#eef3ff" strokeOpacity=".28" strokeWidth="2.5" />
      <text x="58" y="72" textAnchor="middle" fontSize="40" fontWeight="900" fill="#eef3ff" fillOpacity=".92" fontFamily="var(--font-display), system-ui">
        {glyph}
      </text>
      <circle cx="58" cy="58" r="44" fill={`url(#${hi})`} />
    </svg>
  );
}

export function Bars3D({ size = 260, className }: { size?: number; className?: string }) {
  const [top, side, front, glow, base] = useIds(5);
  // isometric bars: [x, height]
  const bars: Array<[number, number]> = [[40, 60], [92, 100], [144, 150]];
  return (
    <svg viewBox="0 0 260 240" width={size} height={(size * 240) / 260} className={className} aria-hidden>
      <defs>
        <linearGradient id={top} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#dbe6ff" />
          <stop offset="100%" stopColor="#7fa6ff" />
        </linearGradient>
        <linearGradient id={front} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4d82ff" />
          <stop offset="100%" stopColor="#1c4fe0" />
        </linearGradient>
        <linearGradient id={side} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1c4fe0" />
          <stop offset="100%" stopColor="#0a1633" />
        </linearGradient>
        <linearGradient id={base} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4d82ff" />
          <stop offset="100%" stopColor="#1539a8" />
        </linearGradient>
        <filter id={glow} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <ellipse cx="130" cy="200" rx="110" ry="26" fill="#2f6bff" opacity=".5" filter={`url(#${glow})`} />
      {/* base plate */}
      <path d="M20 190 L130 160 L240 190 L130 220 Z" fill={`url(#${base})`} />
      <path d="M20 190 L130 220 L130 232 L20 202 Z" fill="#10224d" />
      <path d="M130 220 L240 190 L240 202 L130 232 Z" fill="#0a1633" />
      {bars.map(([x, h], i) => {
        const y = 182 - i * 8;
        return (
          <g key={x}>
            <path d={`M${x} ${y} L${x + 26} ${y - 8} L${x + 26} ${y - 8 - h} L${x} ${y - h} Z`} fill={`url(#${front})`} />
            <path d={`M${x + 26} ${y - 8} L${x + 44} ${y - 2} L${x + 44} ${y - 2 - h} L${x + 26} ${y - 8 - h} Z`} fill={`url(#${side})`} />
            <path d={`M${x} ${y - h} L${x + 26} ${y - 8 - h} L${x + 44} ${y - 2 - h} L${x + 18} ${y + 6 - h} Z`} fill={`url(#${top})`} />
            <path d={`M${x + 3} ${y - h + 6} L${x + 7} ${y - h + 5} L${x + 7} ${y - 8} L${x + 3} ${y - 7} Z`} fill="#fff" opacity=".35" />
          </g>
        );
      })}
      {/* rising arrow */}
      <path d="M52 92 C 100 70, 140 60, 200 22" fill="none" stroke="#7fa6ff" strokeWidth="9" strokeLinecap="round" />
      <path d="M186 16 L214 14 L204 40 Z" fill="#b9cdff" />
    </svg>
  );
}

export function Shield3D({ size = 160, className }: { size?: number; className?: string }) {
  const [face, edge, hi] = useIds(3);
  return (
    <svg viewBox="0 0 160 180" width={size} height={(size * 180) / 160} className={className} aria-hidden>
      <defs>
        <linearGradient id={face} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b9cdff" />
          <stop offset="45%" stopColor="#4d82ff" />
          <stop offset="100%" stopColor="#1539a8" />
        </linearGradient>
        <linearGradient id={edge} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1c4fe0" />
          <stop offset="100%" stopColor="#050b1d" />
        </linearGradient>
        <radialGradient id={hi} cx="30%" cy="20%" r="45%">
          <stop offset="0%" stopColor="#fff" stopOpacity=".7" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M86 18 L150 40 L150 92 C150 132 120 158 86 172 C52 158 22 132 22 92 L22 40 Z" fill={`url(#${edge})`} />
      <path d="M80 10 L142 32 L142 86 C142 126 112 150 80 164 C48 150 18 126 18 86 L18 32 Z" fill={`url(#${face})`} />
      <path d="M80 10 L142 32 L142 86 C142 126 112 150 80 164 C48 150 18 126 18 86 L18 32 Z" fill={`url(#${hi})`} />
      <path d="M52 86 L72 106 L110 66" fill="none" stroke="#eef3ff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Radar3D({ size = 180, className }: { size?: number; className?: string }) {
  const [disc, sweep] = useIds(2);
  return (
    <svg viewBox="0 0 180 180" width={size} height={size} className={className} aria-hidden>
      <defs>
        <radialGradient id={disc} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#10224d" />
          <stop offset="100%" stopColor="#050b1d" />
        </radialGradient>
        <linearGradient id={sweep} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4d82ff" stopOpacity="0" />
          <stop offset="100%" stopColor="#7fa6ff" stopOpacity=".85" />
        </linearGradient>
      </defs>
      <circle cx="90" cy="90" r="84" fill={`url(#${disc})`} stroke="#2f6bff" strokeOpacity=".6" strokeWidth="2" />
      {[60, 38, 16].map((r) => <circle key={r} cx="90" cy="90" r={r} fill="none" stroke="#2f6bff" strokeOpacity=".35" />)}
      <path d="M90 6 V174 M6 90 H174" stroke="#2f6bff" strokeOpacity=".25" />
      <g className="origin-center animate-radar" style={{ transformOrigin: "90px 90px" }}>
        <path d="M90 90 L90 6 A84 84 0 0 1 162 48 Z" fill={`url(#${sweep})`} opacity=".7" />
      </g>
      <circle cx="128" cy="58" r="5" fill="#22e39a" />
      <circle cx="128" cy="58" r="5" fill="#22e39a" className="animate-ping2" style={{ transformOrigin: "128px 58px" }} />
      <circle cx="60" cy="120" r="4" fill="#ff4d6a" opacity=".9" />
    </svg>
  );
}

export function Candles3D({ size = 220, className }: { size?: number; className?: string }) {
  const candles = [
    { x: 20, o: 120, c: 90, h: 70, l: 140, up: true },
    { x: 56, o: 90, c: 110, h: 80, l: 125, up: false },
    { x: 92, o: 108, c: 70, h: 55, l: 118, up: true },
    { x: 128, o: 70, c: 85, h: 60, l: 98, up: false },
    { x: 164, o: 86, c: 40, h: 24, l: 96, up: true },
  ];
  return (
    <svg viewBox="0 0 210 170" width={size} height={(size * 170) / 210} className={className} aria-hidden>
      {candles.map((k) => {
        const top = Math.min(k.o, k.c);
        const h = Math.abs(k.o - k.c);
        const col = k.up ? "#22e39a" : "#ff4d6a";
        return (
          <g key={k.x}>
            <line x1={k.x + 11} x2={k.x + 11} y1={k.h} y2={k.l} stroke={col} strokeWidth="3" strokeLinecap="round" opacity=".8" />
            <rect x={k.x} y={top} width="22" height={h} rx="4" fill={col} />
            <rect x={k.x + 22} y={top + 4} width="6" height={h} rx="2" fill={col} opacity=".35" />
            <rect x={k.x + 3} y={top + 3} width="4" height={Math.max(0, h - 6)} rx="2" fill="#fff" opacity=".35" />
          </g>
        );
      })}
    </svg>
  );
}
