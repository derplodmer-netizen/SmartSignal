import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

/** Platform settings: env defaults overridden by values saved from the Developer Panel. */

export interface DemoFeedSettings {
  enabled: boolean;
  intervalSec: number; // how often a new demo trade appears
  winRate: number; // 0.35 … 0.60 (enforced)
  payoutPct: number; // ≤ 92 (enforced)
  pairs: string[];
}

export interface PlatformSettings {
  tokensPerUsd: number | null;
  minDepositUsd: number | null;
  minTokenBalanceForTrade: number;
  tokensPerTrade: number;
  tradingAccessActivated: boolean;
  demoFeed: DemoFeedSettings;
}

export const DEMO_WIN_RATE_MIN = 0.35;
export const DEMO_WIN_RATE_MAX = 0.6;
export const DEMO_PAYOUT_MAX = 92;

export const DEFAULT_DEMO_PAIRS = [
  "EUR/USD-OTC",
  "GBP/USD-OTC",
  "USD/JPY-OTC",
  "AUD/CAD-OTC",
  "EUR/JPY-OTC",
  "BTC-OTC",
  "ETH-OTC",
  "GOLD-OTC",
];

export function clampDemoFeed(input: Partial<DemoFeedSettings> | undefined): DemoFeedSettings {
  const winRate = Number(input?.winRate ?? 0.5);
  const payout = Number(input?.payoutPct ?? 80);
  const interval = Number(input?.intervalSec ?? 6);
  const pairs = Array.isArray(input?.pairs) ? input!.pairs.filter((p) => typeof p === "string" && p.length <= 32).slice(0, 40) : [];
  return {
    enabled: input?.enabled ?? true,
    intervalSec: Math.min(120, Math.max(3, Number.isFinite(interval) ? Math.round(interval) : 6)),
    winRate: Math.min(DEMO_WIN_RATE_MAX, Math.max(DEMO_WIN_RATE_MIN, Number.isFinite(winRate) ? winRate : 0.5)),
    payoutPct: Math.min(DEMO_PAYOUT_MAX, Math.max(50, Number.isFinite(payout) ? Math.round(payout) : 80)),
    pairs: pairs.length ? pairs : DEFAULT_DEMO_PAIRS,
  };
}

let cached: { at: number; value: PlatformSettings } | null = null;

export async function getPlatformSettings(force = false): Promise<PlatformSettings> {
  if (!force && cached && Date.now() - cached.at < 10_000) return cached.value;
  const rows = await prisma.platformSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value as unknown]));
  const num = (key: string, fallback: number | null) => {
    const v = map.get(key);
    return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
  };
  const value: PlatformSettings = {
    tokensPerUsd: num("tokensPerUsd", env.tokens.perUsd),
    minDepositUsd: num("minDepositUsd", env.tokens.minDepositUsd),
    minTokenBalanceForTrade: num("minTokenBalanceForTrade", env.tokens.minBalanceForTrade) ?? 0,
    tokensPerTrade: Math.round(num("tokensPerTrade", env.tokens.perTrade) ?? 0),
    tradingAccessActivated:
      typeof map.get("tradingAccessActivated") === "boolean"
        ? (map.get("tradingAccessActivated") as boolean)
        : env.broker.tradingEnabledByEnv,
    demoFeed: clampDemoFeed(map.get("demoFeed") as Partial<DemoFeedSettings> | undefined),
  };
  cached = { at: Date.now(), value };
  return value;
}

export async function savePlatformSetting(key: keyof PlatformSettings, value: unknown) {
  await prisma.platformSetting.upsert({
    where: { key },
    create: { key, value: value as never },
    update: { value: value as never },
  });
  cached = null;
}
