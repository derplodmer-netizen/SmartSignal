/**
 * DEMO TRADES FEED — illustrative, generated trades. NOT real trades of Smart Signal users.
 * - Deterministic per time slot (same feed on every instance, nothing is stored in the DB).
 * - Never touches Trades / TokenTransactions / Payments or any user data.
 * - Mix of wins and losses; win rate clamped to 35–60 %, payout ≤ 92 %, no more than 10 wins in a row.
 */

export interface DemoFeedConfig {
  intervalSec: number;
  winRate: number;
  payoutPct: number;
  pairs: string[];
}

export interface DemoTrade {
  id: string;
  nickname: string;
  avatarHue: number;
  avatarInitials: string;
  pair: string;
  direction: "UP" | "DOWN";
  expirySec: number;
  amount: number;
  win: boolean;
  profit: number; // +amount*payout or -amount
  mode: "AUTO" | "SIGNAL";
  at: number; // ms epoch
  demo: true;
}

const EXPIRIES = [30, 60, 60, 120, 180, 300, 300, 900];

const AMOUNTS = [1, 2, 3, 5, 5, 10, 10, 15, 20, 25];
for (let amount = 30; amount <= 1000; amount += 5) {
  AMOUNTS.push(amount);
}

const MAX_WIN_STREAK = 20;
const STREAK_LOOKBACK = 30;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngFor(slot: number) {
  return mulberry32(Math.imul(slot ^ 0x9e3779b9, 2654435761));
}

function rawWin(slot: number, winRate: number): boolean {
  return rngFor(slot)() < winRate;
}

function isDemoWin(slot: number, winRate: number, depth = 0): boolean {
  const baseWin = rawWin(slot, winRate);
  if (!baseWin || depth >= STREAK_LOOKBACK) return baseWin;

  let consecutiveWins = 0;
  for (let offset = 1; offset <= MAX_WIN_STREAK; offset++) {
    if (isDemoWin(slot - offset, winRate, depth + 1)) {
      consecutiveWins++;
    } else {
      break;
    }
  }

  return consecutiveWins < MAX_WIN_STREAK;
}

export function clampConfig(c: DemoFeedConfig): DemoFeedConfig {
  return {
    intervalSec: Math.min(120, Math.max(3, Math.round(c.intervalSec || 6))),
    winRate: Math.min(0.8, Math.max(0.35, c.winRate)),
    payoutPct: Math.min(92, Math.max(50, Math.round(c.payoutPct))),
    pairs: c.pairs.length ? c.pairs : ["EUR/USD-OTC"],
  };
}

export function demoTradeForSlot(slot: number, input: DemoFeedConfig): DemoTrade {
  const c = clampConfig(input);
  const r = rngFor(slot);
  r(); // first value is used for win decision
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length) % arr.length];
  const win = isDemoWin(slot, c.winRate);
  // Neutral numbered handles (not human-looking names): no clash with real people's
  // social-media nicknames, ~90 000 variants so they rarely repeat.
  const traderNo = 10_000 + (Math.floor(r() * 9_000) * 10 + (Math.abs(slot) % 10));
  r(); // keeps the order of the following random draws unchanged
  const amount = pick(AMOUNTS);
  const nickname = `Trader #${traderNo}`;
  r();
  return {
    id: `demo-${slot}`,
    nickname,
    avatarHue: Math.floor(r() * 360),
    avatarInitials: String(traderNo % 100).padStart(2, "0"),
    pair: pick(c.pairs),
    direction: r() < 0.5 ? "UP" : "DOWN",
    expirySec: pick(EXPIRIES),
    amount,
    win,
    profit: win ? Math.round(amount * c.payoutPct) / 100 : -amount,
    mode: r() < 0.5 ? "AUTO" : "SIGNAL",
    at: slot * c.intervalSec * 1000,
    demo: true,
  };
}

/** Latest `count` demo trades up to `now`, newest first. */
export function demoFeed(input: DemoFeedConfig, count = 20, now = Date.now()): DemoTrade[] {
  const c = clampConfig(input);
  const current = Math.floor(now / (c.intervalSec * 1000));
  const out: DemoTrade[] = [];
  for (let i = 0; i < Math.min(100, count); i++) out.push(demoTradeForSlot(current - i, c));
  return out;
}
