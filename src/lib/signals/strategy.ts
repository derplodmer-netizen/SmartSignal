/**
 * Built-in signal strategy (technical analysis on Binodex candles).
 *
 * Rule set ("EMA cross + RSI filter"):
 *  - UP   when the fast EMA crosses ABOVE the slow EMA on the last closed candle,
 *         close is above the slow EMA and RSI is between rsiUpMin and rsiUpMax (momentum, not overbought);
 *  - DOWN when the fast EMA crosses BELOW the slow EMA, close is below the slow EMA
 *         and RSI is between rsiDownMin and rsiDownMax (momentum, not oversold).
 *  - No signal otherwise. Flat markets (tiny EMA spread) are skipped.
 *
 * This is a generic, transparent rule — it does NOT guarantee profit. Results of every
 * auto signal are recorded from real quotes after expiry.
 */

export type Candle = [number, number, number, number, number, number?]; // [time, open, high, low, close, volume]

export interface StrategyParams {
  fast: number;
  slow: number;
  rsiPeriod: number;
  rsiUpMin: number;
  rsiUpMax: number;
  rsiDownMin: number;
  rsiDownMax: number;
  minSpreadPct: number; // minimum |fast-slow|/price after the cross, in %
}

export const DEFAULT_STRATEGY: StrategyParams = {
  fast: 9,
  slow: 21,
  rsiPeriod: 14,
  rsiUpMin: 50,
  rsiUpMax: 70,
  rsiDownMin: 30,
  rsiDownMax: 50,
  minSpreadPct: 0.002,
};

export function ema(values: number[], period: number): number[] {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  const out: number[] = [];
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** Wilder's RSI. Returns an array aligned with `values` (undefined before the first value). */
export function rsi(values: number[], period: number): number[] {
  const out: number[] = [];
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  gain /= period;
  loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

export interface StrategySignal {
  direction: "UP" | "DOWN";
  price: number; // close of the signal candle
  candleTime: number;
  reason: string;
  indicators: { emaFast: number; emaSlow: number; rsi: number };
}

/**
 * Evaluate the last CLOSED candle. `candles` must be sorted by time ascending.
 * `now` is used to drop the still-forming candle.
 */
export function evaluate(candles: Candle[], params: StrategyParams = DEFAULT_STRATEGY, opts: { now?: number; intervalMs?: number } = {}): StrategySignal | null {
  const intervalMs = opts.intervalMs ?? 60_000;
  const now = opts.now ?? Date.now();
  const norm = candles
    .map((c) => [c[0] < 1e12 ? c[0] * 1000 : c[0], c[1], c[2], c[3], c[4]] as [number, number, number, number, number])
    .filter((c) => Number.isFinite(c[4]) && c[4] > 0)
    .sort((a, b) => a[0] - b[0]);
  // drop the forming candle (opened less than one interval ago)
  const closed = norm.filter((c) => c[0] + intervalMs <= now);
  if (closed.length < params.slow + 3) return null;

  const closes = closed.map((c) => c[4]);
  const f = ema(closes, params.fast);
  const s = ema(closes, params.slow);
  const r = rsi(closes, params.rsiPeriod);
  const i = closes.length - 1;
  const fNow = f[i], fPrev = f[i - 1], sNow = s[i], sPrev = s[i - 1], rNow = r[i];
  if ([fNow, fPrev, sNow, sPrev, rNow].some((v) => v === undefined || !Number.isFinite(v))) return null;

  const price = closes[i];
  const spreadPct = (Math.abs(fNow - sNow) / price) * 100;
  if (spreadPct < params.minSpreadPct) return null;

  const crossUp = fPrev <= sPrev && fNow > sNow;
  const crossDown = fPrev >= sPrev && fNow < sNow;
  const ind = { emaFast: fNow, emaSlow: sNow, rsi: Math.round(rNow * 10) / 10 };

  if (crossUp && price > sNow && rNow >= params.rsiUpMin && rNow <= params.rsiUpMax) {
    return { direction: "UP", price, candleTime: closed[i][0], indicators: ind, reason: `EMA${params.fast} crossed above EMA${params.slow}, RSI ${ind.rsi}` };
  }
  if (crossDown && price < sNow && rNow >= params.rsiDownMin && rNow <= params.rsiDownMax) {
    return { direction: "DOWN", price, candleTime: closed[i][0], indicators: ind, reason: `EMA${params.fast} crossed below EMA${params.slow}, RSI ${ind.rsi}` };
  }
  return null;
}

/** Outcome of a signal from entry/exit prices. */
export function signalOutcome(direction: "UP" | "DOWN", entry: number, exit: number): "WIN" | "LOSS" | "DRAW" {
  if (exit === entry) return "DRAW";
  return (direction === "UP") === exit > entry ? "WIN" : "LOSS";
}
