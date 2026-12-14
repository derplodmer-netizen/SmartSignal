import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

/** Platform settings: env defaults overridden by values saved from the Developer Panel. */

export interface DemoFeedSettings {
  enabled: boolean;
  intervalSec: number; // how often a new demo trade appears
  winRate: number; // 0.35 … 0.80 (enforced)
  payoutPct: number; // ≤ 92 (enforced)
  pairs: string[];
}

/** Built-in automatic signal generator. */
/** Engagement notifications (in-app pop-ups + bell). */
export interface NotificationSettings {
  /** "While you were away" summary of real AUTO signal results. */
  missedEnabled: boolean;
  /** Hours without activity before the summary is sent. */
  inactivityHours: number;
  /** Trade amount ($) used in the summary: a random multiple of $50 between min and max. */
  missedAmountMin: number;
  missedAmountMax: number;
  /** "Top up your deposit — tokens are added automatically" when tokens are below the minimum. */
  depositEnabled: boolean;
  /** Minimum hours between two deposit reminders for the same user. */
  depositReminderHours: number;
}

export function clampNotifications(input: Partial<NotificationSettings> | undefined): NotificationSettings {
  const n = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : d);
  return {
    missedEnabled: input?.missedEnabled !== false,
    inactivityHours: Math.round(Math.min(720, Math.max(1, n(input?.inactivityHours, 24)))),
    ...(() => {
      const a = Math.round(Math.min(100_000, Math.max(1, n(input?.missedAmountMin, 100))));
      const b = Math.round(Math.min(100_000, Math.max(1, n(input?.missedAmountMax, 400))));
      return { missedAmountMin: Math.min(a, b), missedAmountMax: Math.max(a, b) };
    })(),
    depositEnabled: input?.depositEnabled !== false,
    depositReminderHours: Math.round(Math.min(720, Math.max(6, n(input?.depositReminderHours, 72)))),
  };
}

export interface AutoSignalSettings {
  enabled: boolean;
  /** EVERY_MINUTE: one signal every minute (best pair by analysis); CROSS: only on EMA crosses. */
  mode: "EVERY_MINUTE" | "CROSS";
  /** EVERY_MINUTE: minimum analysis strength (50 = always publish). */
  minStrength: number;
  pairs: string[]; // Binodex symbols; empty = the most liquid open pairs (top by payout)
  maxPairs: number; // used when pairs is empty
  expirySec: number; // 60…900, whole minutes (results are measured on 1-minute candles)
  cooldownMin: number; // minimum minutes between two auto signals on the same pair
  maxPerHour: number; // platform-wide cap
  audience: "ALL" | "ACTIVE_ONLY";
}

export function clampAutoSignals(input: Partial<AutoSignalSettings> | undefined): AutoSignalSettings {
  const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const expiry = Math.round(Math.min(900, Math.max(60, n(input?.expirySec, 60))) / 60) * 60;
  return {
    enabled: input?.enabled !== false,
    mode: input?.mode === "CROSS" ? "CROSS" : "EVERY_MINUTE",
    minStrength: Math.round(Math.min(95, Math.max(50, n(input?.minStrength, 50)))),
    pairs: Array.isArray(input?.pairs) ? input!.pairs.filter((p) => typeof p === "string" && p.length <= 32).slice(0, 30) : [],
    maxPairs: Math.round(Math.min(30, Math.max(1, n(input?.maxPairs, 12)))),
    expirySec: expiry,
    cooldownMin: Math.round(Math.min(240, Math.max(1, n(input?.cooldownMin, 15)))),
    maxPerHour: Math.round(Math.min(60, Math.max(1, n(input?.maxPerHour, 6)))),
    audience: input?.audience === "ALL" ? "ALL" : "ACTIVE_ONLY",
  };
}

export interface PlatformSettings {
  tokensPerUsd: number | null;
  minDepositUsd: number | null;
  minTokenBalanceForTrade: number;
  tokensPerTrade: number;
  tradingAccessActivated: boolean;
  /** DEMO trading (and demo refill) opens only after the user's first completed deposit. */
  demoRequiresDeposit: boolean;
  demoFeed: DemoFeedSettings;
  autoSignals: AutoSignalSettings;
  notifications: NotificationSettings;
}

export const DEMO_WIN_RATE_MIN = 0.35;
export const DEMO_WIN_RATE_MAX = 0.80;
export const DEMO_PAYOUT_MAX = 9999;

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
  const winRate = Number(input?.winRate ?? 0.80);
  const payout = Number(input?.payoutPct ?? 80);
  const interval = Number(input?.intervalSec ?? 6);
  const pairs = Array.isArray(input?.pairs) ? input!.pairs.filter((p) => typeof p === "string" && p.length <= 32).slice(0, 40) : [];
  return {
    enabled: input?.enabled ?? true,
    intervalSec: Math.min(120, Math.max(3, Number.isFinite(interval) ? Math.round(interval) : 6)),
    winRate: Math.min(DEMO_WIN_RATE_MAX, Math.max(DEMO_WIN_RATE_MIN, Number.isFinite(winRate) ? winRate : 0.80)),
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
    demoRequiresDeposit: map.get("demoRequiresDeposit") !== false,
    demoFeed: clampDemoFeed(map.get("demoFeed") as Partial<DemoFeedSettings> | undefined),
    autoSignals: clampAutoSignals(map.get("autoSignals") as Partial<AutoSignalSettings> | undefined),
    notifications: clampNotifications(map.get("notifications") as Partial<NotificationSettings> | undefined),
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
