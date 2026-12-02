import { brokerFetch } from "./http";
import { isOfferedPair } from "./pair-filter";
import type { BinaryPair, BrokerClosedTrade, BrokerOpenTrade, BrokerUser, Candle } from "./types";

/** Market data and account reads — routes confirmed by github.com/binodex/broker-web. */

let pairsCache: { at: number; data: BinaryPair[] } | null = null;

/** GET /v1/broker/pairs/binary (public), unfiltered. Cached for 60 s per instance. */
export async function getAllBinaryPairs(): Promise<BinaryPair[]> {
  if (pairsCache && Date.now() - pairsCache.at < 60_000) return pairsCache.data;
  const data = await brokerFetch<BinaryPair[]>("/broker/pairs/binary");
  pairsCache = { at: Date.now(), data: Array.isArray(data) ? data : [] };
  return pairsCache.data;
}

/** Pairs offered on the platform: currency pairs (OTC + official) with payout ≥ 80 %. */
export async function getBinaryPairs(): Promise<BinaryPair[]> {
  return (await getAllBinaryPairs()).filter(isOfferedPair);
}

export async function findPair(assetId: number): Promise<BinaryPair | undefined> {
  return (await getBinaryPairs()).find((p) => p.id === assetId);
}

/** GET /v1/broker/chart?asset_id&interval&limit&start_time */
export async function getCandles(assetId: number, interval = "1m", limit = 120): Promise<Candle[]> {
  const params = new URLSearchParams({
    asset_id: String(assetId),
    interval,
    limit: String(limit),
    start_time: String(Date.now() - limit * intervalMs(interval)),
  });
  return brokerFetch<Candle[]>(`/broker/chart?${params}`);
}

function intervalMs(interval: string): number {
  const m = /^(\d+)([smhd])$/.exec(interval);
  if (!m) return 60_000;
  const n = Number(m[1]);
  return n * { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2] as "s" | "m" | "h" | "d"];
}

/** GET /v1/broker/user — balances (real + demo), level, min trade amount. */
export async function getBrokerUser(token: string): Promise<BrokerUser> {
  return brokerFetch<BrokerUser>("/broker/user", { token });
}

/** GET /v1/broker/user/trades?status=open|closed&is_demo&limit&offset */
export async function getBrokerTrades(
  token: string,
  q: { status?: "open" | "closed"; isDemo?: boolean; limit?: number; offset?: number } = {},
): Promise<Array<BrokerOpenTrade | BrokerClosedTrade>> {
  const params = new URLSearchParams();
  if (q.status) params.set("status", q.status);
  if (q.isDemo !== undefined) params.set("is_demo", String(q.isDemo));
  if (q.limit) params.set("limit", String(q.limit));
  if (q.offset) params.set("offset", String(q.offset));
  const qs = params.toString();
  const data = await brokerFetch<{ trades: Array<BrokerOpenTrade | BrokerClosedTrade> }>(
    `/broker/user/trades${qs ? `?${qs}` : ""}`,
    { token },
  );
  return data?.trades ?? [];
}

/** POST /v1/broker/user/demo/topup — refill demo balance (only when demo total <= 10 USD). */
export async function topupDemo(token: string) {
  return brokerFetch<{ credited: number; demo: { available: number; held: number; total: number } }>(
    "/broker/user/demo/topup",
    { method: "POST", token },
  );
}

/** Durations offered by the official terminal (seconds). OTC pairs allow 15–30 s. */
export const OTC_DURATIONS = [15, 30, 60, 120, 180, 240, 300, 900, 1800, 3600];
export const SPOT_DURATIONS = [60, 120, 180, 240, 300, 900, 1800, 3600];

export function allowedDurations(pair: Pick<BinaryPair, "is_otc" | "min_timeframe" | "max_timeframe"> | null): number[] {
  const otc = Boolean(pair?.is_otc) || (pair?.min_timeframe ?? 60) < 60;
  const ladder = otc ? OTC_DURATIONS : SPOT_DURATIONS;
  if (!pair) return ladder;
  const floor = Math.max(15, ladder[0], pair.min_timeframe >= 15 ? pair.min_timeframe : 0);
  return ladder.filter((d) => d >= floor && d <= pair.max_timeframe);
}
