import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { allowedDurations, getBinaryPairs, getCandles } from "@/lib/binodex/market";
import type { BinaryPair } from "@/lib/binodex/types";
import { DEFAULT_STRATEGY, evaluate, signalOutcome } from "@/lib/signals/strategy";
import { getPlatformSettings, type AutoSignalSettings } from "./settings";
import { parseRisk } from "@/lib/validation";

/**
 * Built-in automatic signal generator (runs in the worker).
 *  1. picks pairs (configured list or the most liquid open pairs),
 *  2. reads 1-minute candles from Binodex (GET /v1/broker/chart),
 *  3. applies the EMA-cross + RSI strategy to the last closed candle,
 *  4. publishes an ACTIVE signal (source AUTO) — SIGNAL users see it in their feed,
 *     AUTO users get a trade opened by the auto-trading step of the worker,
 *  5. after expiry records the real outcome (entry vs exit price from Binodex quotes).
 */

const MINUTE = 60_000;

function pickExpiry(pair: BinaryPair, wanted: number): number | null {
  const allowed = allowedDurations(pair).filter((d) => d >= 60 && d % 60 === 0);
  if (!allowed.length) return null;
  if (allowed.includes(wanted)) return wanted;
  return allowed.reduce((best, d) => (Math.abs(d - wanted) < Math.abs(best - wanted) ? d : best), allowed[0]);
}

/** Pairs chosen by users who run AUTO TRADING (their own pair selection is honoured). */
async function autoUsersPairs(): Promise<Set<string>> {
  const rows = await prisma.userSettings.findMany({
    where: { autoTradingEnabled: true, autoTradingBlocked: false, tradingMode: "AUTO", user: { accessStatus: "ACTIVE" } },
    select: { riskSettings: true },
  });
  const out = new Set<string>();
  for (const r of rows) for (const p of parseRisk(r.riskSettings).pairs) out.add(p);
  return out;
}

async function selectPairs(cfg: AutoSignalSettings): Promise<BinaryPair[]> {
  const all = (await getBinaryPairs()).filter((p) => !p.scheduled_until || p.scheduled_until > Date.now());
  const base = cfg.pairs.length ? all.filter((p) => cfg.pairs.includes(p.symbol)) : [...all].sort((a, b) => b.payout - a.payout).slice(0, cfg.maxPairs);
  const wanted = await autoUsersPairs();
  const extra = all.filter((p) => wanted.has(p.symbol) && !base.some((b) => b.id === p.id)).slice(0, 30);
  return [...base, ...extra];
}

export interface GeneratorReport {
  checked: number;
  published: Array<{ pair: string; direction: string; reason: string }>;
  skipped: string[];
}

export async function generateAutoSignals(now = Date.now()): Promise<GeneratorReport> {
  const report: GeneratorReport = { checked: 0, published: [], skipped: [] };
  const cfg = (await getPlatformSettings(true)).autoSignals;
  if (!cfg.enabled) return report;

  const lastHour = await prisma.signal.count({ where: { source: "AUTO", createdAt: { gte: new Date(now - 60 * MINUTE) } } });
  let budget = cfg.maxPerHour - lastHour;
  if (budget <= 0) {
    report.skipped.push("hourly cap reached");
    return report;
  }

  for (const pair of await selectPairs(cfg)) {
    if (budget <= 0) break;
    report.checked++;
    const recent = await prisma.signal.findFirst({
      where: {
        pair: pair.symbol,
        OR: [
          { source: "AUTO", createdAt: { gte: new Date(now - cfg.cooldownMin * MINUTE) } },
          { status: { in: ["PENDING", "ACTIVE"] } },
        ],
      },
      select: { id: true },
    });
    if (recent) {
      report.skipped.push(`${pair.symbol}: cooldown/active`);
      continue;
    }
    const expiry = pickExpiry(pair, cfg.expirySec);
    if (!expiry) {
      report.skipped.push(`${pair.symbol}: no minute expiry`);
      continue;
    }
    let candles;
    try {
      candles = await getCandles(pair.id, "1m", 60);
    } catch (e) {
      report.skipped.push(`${pair.symbol}: quotes unavailable (${e instanceof Error ? e.message : "error"})`);
      continue;
    }
    const sig = evaluate(candles, DEFAULT_STRATEGY, { now, intervalMs: MINUTE });
    // Only act on a candle that has just closed (no stale entries).
    if (!sig || now - (sig.candleTime + MINUTE) > 90_000) continue;

    await prisma.signal.create({
      data: {
        assetId: pair.id,
        pair: pair.symbol,
        direction: sig.direction,
        expiry,
        comment: sig.reason,
        source: "AUTO",
        entryPrice: new Prisma.Decimal(sig.price),
        status: "ACTIVE",
        audience: cfg.audience,
        startAt: new Date(now),
        publishedAt: new Date(now),
      },
    });
    budget--;
    report.published.push({ pair: pair.symbol, direction: sig.direction, reason: sig.reason });
  }
  return report;
}

/**
 * Record the outcome of completed AUTO signals from real Binodex quotes:
 * exit = close of the 1-minute candle that contains the expiry moment (≤ 60 s after it).
 */
export async function settleAutoSignals(now = Date.now()): Promise<number> {
  const pending = await prisma.signal.findMany({
    // Only recent signals: quotes for that minute must still be available from the chart endpoint.
    where: { source: "AUTO", status: "COMPLETED", result: null, entryPrice: { not: null }, assetId: { not: null }, closedAt: { gte: new Date(now - 6 * 3_600_000) } },
    take: 50,
    orderBy: { closedAt: "asc" },
  });
  let settled = 0;
  for (const s of pending) {
    const start = (s.startAt ?? s.publishedAt ?? s.createdAt).getTime();
    const end = start + s.expiry * 1000;
    const candleOpen = Math.floor(end / MINUTE) * MINUTE;
    if (now < candleOpen + MINUTE + 5_000) continue; // that candle has not closed yet
    let candles;
    try {
      const minutesBack = Math.min(500, Math.ceil((now - candleOpen) / MINUTE) + 5);
      candles = await getCandles(s.assetId!, "1m", minutesBack);
    } catch {
      continue;
    }
    const c = candles.find((k) => (k[0] < 1e12 ? k[0] * 1000 : k[0]) === candleOpen);
    if (!c || !(c[4] > 0)) continue; // retried on the next tick; after 6 h it is left for a manual result
    const exit = c[4];
    const result = signalOutcome(s.direction, Number(s.entryPrice), exit);
    const upd = await prisma.signal.updateMany({
      where: { id: s.id, result: null },
      data: { exitPrice: new Prisma.Decimal(exit), result },
    });
    settled += upd.count;
  }
  return settled;
}
