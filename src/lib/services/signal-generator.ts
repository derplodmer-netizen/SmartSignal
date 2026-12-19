import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { allowedDurations, getBinaryPairs, getCandles } from "@/lib/binodex/market";
import type { BinaryPair } from "@/lib/binodex/types";
import { DEFAULT_STRATEGY, analyzeNow, evaluate, signalOutcome, type MarketView } from "@/lib/signals/strategy";
import { getPlatformSettings, type AutoSignalSettings } from "./settings";
import { pickDiverse } from "@/lib/signals/diversify";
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

/** Pair selections of users who run AUTO TRADING (each non-empty selection, deduplicated). */
async function autoUsersPairSets(): Promise<string[][]> {
  const rows = await prisma.userSettings.findMany({
    where: { autoTradingEnabled: true, autoTradingBlocked: false, tradingMode: "AUTO", user: { accessStatus: "ACTIVE" } },
    select: { riskSettings: true },
  });
  const seen = new Map<string, string[]>();
  for (const r of rows) {
    const pairs = parseRisk(r.riskSettings).pairs;
    if (pairs.length) seen.set([...pairs].sort().join("|"), pairs);
  }
  return Array.from(seen.values());
}

async function autoUsersPairs(): Promise<Set<string>> {
  return new Set((await autoUsersPairSets()).flat());
}

async function selectPairs(cfg: AutoSignalSettings): Promise<BinaryPair[]> {
  const all = (await getBinaryPairs()).filter((p) => !p.scheduled_until || p.scheduled_until > Date.now());
  const base = cfg.pairs.length ? all.filter((p) => cfg.pairs.includes(p.symbol)) : [...all].sort((a, b) => b.payout - a.payout).slice(0, Math.max(cfg.maxPairs, 12));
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
  const cfg = (await getPlatformSettings(true)).autoSignals;
  if (!cfg.enabled) return { checked: 0, published: [], skipped: [] };
  return cfg.mode === "EVERY_MINUTE" ? generateEveryMinute(cfg, now) : generateOnCross(cfg, now);
}

/**
 * EVERY_MINUTE: right after each 1-minute candle closes, analyse the candidate pairs and
 * publish ONE signal — the pair with the strongest reading. If some AUTO users trade only
 * pairs that were not chosen, the best of their pairs is published too, so every auto trader
 * gets one trade per minute.
 */
async function generateEveryMinute(cfg: AutoSignalSettings, now: number): Promise<GeneratorReport> {
  const report: GeneratorReport = { checked: 0, published: [], skipped: [] };
  const minuteStart = Math.floor(now / MINUTE) * MINUTE;
  const sec = (now - minuteStart) / 1000;
  if (sec < 2 || sec > 45) return report; // wait for the fresh candle; don't publish late in the minute
  const already = await prisma.signal.count({ where: { source: "AUTO", createdAt: { gte: new Date(minuteStart) } } });
  if (already > 0) return report; // this minute's signal is out (also safe across worker restarts)

  const pairs = await selectPairs(cfg);
  const views = new Map<string, { pair: BinaryPair; view: MarketView; expiry: number }>();
  await Promise.all(
    pairs.map(async (pair) => {
      const expiry = pickExpiry(pair, cfg.expirySec);
      if (!expiry) return report.skipped.push(`${pair.symbol}: no minute expiry`);
      try {
        const view = analyzeNow(await getCandles(pair.id, "1m", 60), { now, intervalMs: MINUTE });
        report.checked++;
        // the analysed candle must be the one that has just closed
        if (view && view.candleTime >= minuteStart - 2 * MINUTE && view.strength >= cfg.minStrength) views.set(pair.symbol, { pair, view, expiry });
      } catch (e) {
        report.skipped.push(`${pair.symbol}: quotes unavailable (${e instanceof Error ? e.message : "error"})`);
      }
    }),
  );
  if (!views.size) return report;

  // Rotation: pairs used in the last few minutes are skipped while other good pairs exist.
  const recent = (
    await prisma.signal.findMany({
      where: { source: "AUTO", createdAt: { gte: new Date(now - 10 * MINUTE) } },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: { pair: true },
    })
  ).map((r) => r.pair);
  const best = (symbols: string[]) =>
    pickDiverse(
      symbols.flatMap((s) => {
        const v = views.get(s);
        return v ? [{ ...v, symbol: s, strength: v.view.strength }] : [];
      }),
      recent,
    );

  const chosen = new Map<string, NonNullable<ReturnType<typeof best>>>();
  const top = best(Array.from(views.keys()));
  if (top) chosen.set(top.pair.symbol, top);
  for (const set of await autoUsersPairSets()) {
    if (chosen.size >= 6) break;
    if (set.some((s) => chosen.has(s))) continue;
    const b = best(set);
    if (b) chosen.set(b.pair.symbol, b);
  }

  for (const { pair, view, expiry } of chosen.values()) {
    await prisma.signal.create({
      data: {
        assetId: pair.id,
        pair: pair.symbol,
        direction: view.direction,
        expiry,
        comment: `${view.reason} · strength ${view.strength}%`,
        source: "AUTO",
        entryPrice: new Prisma.Decimal(view.price),
        status: "ACTIVE",
        audience: cfg.audience,
        startAt: new Date(now),
        publishedAt: new Date(now),
      },
    });
    report.published.push({ pair: pair.symbol, direction: view.direction, reason: view.reason });
  }
  return report;
}

/** CROSS: publish only on a fresh EMA cross confirmed by RSI (rarer signals). */
async function generateOnCross(cfg: AutoSignalSettings, now: number): Promise<GeneratorReport> {
  const report: GeneratorReport = { checked: 0, published: [], skipped: [] };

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
    // Retry only for 30 minutes: if the minute candle is not there by then, it will not appear later.
    where: { source: "AUTO", status: "COMPLETED", result: null, entryPrice: { not: null }, assetId: { not: null }, closedAt: { gte: new Date(now - 30 * MINUTE) } },
    take: 50,
    orderBy: { closedAt: "asc" },
  });
  // One quotes request per pair per tick (not one per signal).
  const candleCache = new Map<number, Promise<Awaited<ReturnType<typeof getCandles>> | null>>();
  const candlesFor = (assetId: number) => {
    if (!candleCache.has(assetId)) candleCache.set(assetId, getCandles(assetId, "1m", 60).catch(() => null));
    return candleCache.get(assetId)!;
  };
  let settled = 0;
  for (const s of pending) {
    const start = (s.startAt ?? s.publishedAt ?? s.createdAt).getTime();
    const end = start + s.expiry * 1000;
    const candleOpen = Math.floor(end / MINUTE) * MINUTE;
    if (now < candleOpen + MINUTE + 5_000) continue; // that candle has not closed yet
    const candles = await candlesFor(s.assetId!);
    if (!candles) continue;
    const c = candles.find((k) => (k[0] < 1e12 ? k[0] * 1000 : k[0]) === candleOpen);
    if (!c || !(c[4] > 0)) continue; // retried on the next tick for up to 30 minutes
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
