import { describe, expect, it } from "vitest";
import { clampConfig, demoFeed } from "@/lib/demo-feed";

const cfg = { intervalSec: 5, winRate: 0.5, payoutPct: 80, pairs: ["EUR/USD-OTC", "BTC-OTC"] };

describe("Demo trades feed", () => {
  it("is deterministic per time slot (same on every instance)", () => {
    const now = 1_800_000_000_000;
    expect(demoFeed(cfg, 10, now)).toEqual(demoFeed(cfg, 10, now));
  });
  it("contains both wins and losses, every item labeled demo", () => {
    const items = demoFeed(cfg, 100, 1_800_000_000_000);
    expect(items.some((i) => i.win)).toBe(true);
    expect(items.some((i) => !i.win)).toBe(true);
    expect(items.every((i) => i.demo === true)).toBe(true);
    expect(items.filter((i) => !i.win).every((i) => i.profit === -i.amount)).toBe(true);
  });
  it("never shows more than 3 wins in a row", () => {
    const items = demoFeed({ ...cfg, winRate: 0.6 }, 100, 1_800_000_000_000).reverse();
    let streak = 0;
    let max = 0;
    for (const i of items) {
      streak = i.win ? streak + 1 : 0;
      max = Math.max(max, streak);
    }
    expect(max).toBeLessThanOrEqual(3);
  });
  it("clamps win rate to 35–60 % and payout to ≤ 92 %", () => {
    const c = clampConfig({ intervalSec: 1, winRate: 0.99, payoutPct: 300, pairs: [] });
    expect(c.winRate).toBe(0.6);
    expect(c.payoutPct).toBe(92);
    expect(c.intervalSec).toBe(3);
    expect(clampConfig({ ...cfg, winRate: 0.1 }).winRate).toBe(0.35);
  });
  it("realised win share stays within the allowed band over many slots", () => {
    const items = demoFeed({ ...cfg, winRate: 0.6 }, 100, 1_900_000_000_000);
    const share = items.filter((i) => i.win).length / items.length;
    expect(share).toBeLessThanOrEqual(0.72);
  });
});
