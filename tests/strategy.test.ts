import { describe, expect, it } from "vitest";
import { ema, evaluate, rsi, signalOutcome, type Candle } from "@/lib/signals/strategy";

const MIN = 60_000;
/** Build closed 1-minute candles from a list of closes. */
function candles(closes: number[], t0 = 1_800_000_000_000): Candle[] {
  return closes.map((c, i) => [t0 + i * MIN, closes[i - 1] ?? c, Math.max(c, closes[i - 1] ?? c), Math.min(c, closes[i - 1] ?? c), c]);
}
const nowAfter = (cs: Candle[]) => cs[cs.length - 1][0] + MIN + 1000;

describe("Auto signal strategy (EMA cross + RSI)", () => {
  it("ema / rsi basics", () => {
    expect(ema([1, 2, 3], 3)[2]).toBeCloseTo(2);
    const up = rsi(Array.from({ length: 30 }, (_, i) => 100 + i), 14);
    expect(up[29]).toBe(100);
  });

  it("signals UP on a fresh bullish cross", () => {
    // gentle decline, then a steady rise that makes EMA9 cross above EMA21 on the last candle
    const closes = [...Array.from({ length: 30 }, (_, i) => 1.1 - i * 0.0004)];
    let found = null;
    for (let k = 1; k <= 25 && !found; k++) {
      const series = [...closes, ...Array.from({ length: k }, (_, i) => closes[29] + (i + 1) * 0.0006)];
      const cs = candles(series);
      found = evaluate(cs, undefined, { now: nowAfter(cs) });
    }
    expect(found?.direction).toBe("UP");
    expect(found?.reason).toMatch(/EMA9 crossed above EMA21/);
  });

  it("signals DOWN on a fresh bearish cross", () => {
    const closes = Array.from({ length: 30 }, (_, i) => 1.1 + i * 0.0004);
    let found = null;
    for (let k = 1; k <= 25 && !found; k++) {
      const series = [...closes, ...Array.from({ length: k }, (_, i) => closes[29] - (i + 1) * 0.0006)];
      const cs = candles(series);
      found = evaluate(cs, undefined, { now: nowAfter(cs) });
    }
    expect(found?.direction).toBe("DOWN");
  });

  it("no signal on flat market, too little history, or only the forming candle", () => {
    const flat = candles(Array.from({ length: 60 }, () => 1.1));
    expect(evaluate(flat, undefined, { now: nowAfter(flat) })).toBeNull();
    const short = candles([1, 1.01, 1.02]);
    expect(evaluate(short, undefined, { now: nowAfter(short) })).toBeNull();
  });

  it("outcome from entry/exit", () => {
    expect(signalOutcome("UP", 1, 1.1)).toBe("WIN");
    expect(signalOutcome("UP", 1, 0.9)).toBe("LOSS");
    expect(signalOutcome("DOWN", 1, 0.9)).toBe("WIN");
    expect(signalOutcome("DOWN", 1, 1)).toBe("DRAW");
  });
});

describe("On-demand analysis (SIGNAL TRADING)", () => {
  it("follows the trend and reports strength", async () => {
    const { analyzeNow } = await import("@/lib/signals/strategy");
    const up = candles(Array.from({ length: 50 }, (_, i) => 1 + i * 0.001 + (i % 3) * 0.0002));
    const v = analyzeNow(up, { now: nowAfter(up) });
    expect(v?.direction).toBe("UP");
    expect(v!.strength).toBeGreaterThanOrEqual(50);
    const down = candles(Array.from({ length: 50 }, (_, i) => 2 - i * 0.001));
    expect(analyzeNow(down, { now: nowAfter(down) })?.direction).toBe("DOWN");
    expect(analyzeNow(candles([1, 2, 3]), {})).toBeNull();
  });
});

describe("Pair rotation", () => {
  it("does not keep picking the same pair when several are equally strong", async () => {
    const { pickDiverse } = await import("@/lib/signals/diversify");
    const items = ["USD/JPY", "EUR/USD", "GBP/USD", "AUD/CAD"].map((symbol) => ({ symbol, strength: 68 }));
    const recent: string[] = [];
    const counts: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      const p = pickDiverse(items, recent)!;
      counts[p.symbol] = (counts[p.symbol] ?? 0) + 1;
      recent.unshift(p.symbol);
      recent.splice(3);
    }
    for (const s of ["USD/JPY", "EUR/USD", "GBP/USD", "AUD/CAD"]) expect(counts[s]).toBeGreaterThan(60);
  });
  it("skips weak pairs and recently used pairs", async () => {
    const { pickDiverse } = await import("@/lib/signals/diversify");
    const items = [{ symbol: "A", strength: 95 }, { symbol: "B", strength: 86 }, { symbol: "C", strength: 50 }];
    for (let i = 0; i < 50; i++) expect(pickDiverse(items, ["A"])!.symbol).toBe("B");
  });
});
