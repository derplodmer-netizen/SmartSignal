import { z } from "zod";
import { ApiError, json, requireActiveUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { allowedDurations, findPair, getBinaryPairs, getCandles } from "@/lib/binodex/market";
import { isOtcPair } from "@/lib/binodex/pair-filter";
import type { BinaryPair } from "@/lib/binodex/types";
import { analyzeNow, type MarketView } from "@/lib/signals/strategy";
import { pickDiverse } from "@/lib/signals/diversify";

/** Last auto-picked pairs per user (in memory) so "Auto pair" rotates instead of repeating. */
const recentPicks = new Map<string, string[]>();

export const dynamic = "force-dynamic";

const query = z.object({
  assetId: z.union([z.literal("auto"), z.coerce.number().int().positive()]),
  expiry: z.coerce.number().int().min(5).max(86_400),
});

function closestExpiry(pair: BinaryPair, wanted: number): number | null {
  const allowed = allowedDurations(pair);
  if (!allowed.length) return null;
  return allowed.reduce((b, d) => (Math.abs(d - wanted) < Math.abs(b - wanted) ? d : b), allowed[0]);
}

async function analyse(pair: BinaryPair, expiry: number): Promise<MarketView | null> {
  // Candle size follows the expiry: short trades read 1-minute candles, long ones 5-minute.
  const intervalMs = expiry <= 300 ? 60_000 : 300_000;
  const candles = await getCandles(pair.id, expiry <= 300 ? "1m" : "5m", 80);
  return analyzeNow(candles, { intervalMs });
}

/**
 * SIGNAL TRADING: the site analyses current Binodex quotes and returns a direction.
 * assetId=auto → the site picks the pair with the strongest reading itself.
 * Nothing is traded here — the user opens the trade himself.
 */
export const GET = route(
  async (req) => {
    const user = await requireActiveUser();
    const settings = await prisma.userSettings.findUnique({ where: { userId: user.id }, select: { signalsAllowed: true } });
    if (settings && !settings.signalsAllowed) throw new ApiError(403, "SIGNALS_DENIED", "Signals are not allowed for this user");
    const sp = new URL(req.url).searchParams;
    const q = query.parse({ assetId: sp.get("assetId"), expiry: sp.get("expiry") });

    let best: { pair: BinaryPair; expiry: number; view: MarketView } | null = null;
    if (q.assetId === "auto") {
      const open = (await getBinaryPairs()).filter((p) => !p.scheduled_until || p.scheduled_until > Date.now());
      const candidates = [...open].sort((a, b) => b.payout - a.payout).slice(0, 24);
      const results = await Promise.all(
        candidates.map(async (pair) => {
          const expiry = closestExpiry(pair, q.expiry);
          if (!expiry) return null;
          const view = await analyse(pair, expiry).catch(() => null);
          return view ? { pair, expiry, view } : null;
        }),
      );
      const valid = results.flatMap((r) => (r ? [{ ...r, symbol: r.pair.symbol, strength: r.view.strength }] : []));
      const recent = recentPicks.get(user.id) ?? [];
      best = pickDiverse(valid, recent);
      if (best) {
        recentPicks.set(user.id, [best.pair.symbol, ...recent.filter((s) => s !== best!.pair.symbol)].slice(0, 3));
        if (recentPicks.size > 5000) recentPicks.delete(recentPicks.keys().next().value!);
      }
    } else {
      const pair = await findPair(q.assetId);
      if (!pair) throw new ApiError(404, "UNKNOWN_PAIR", "Unknown pair");
      if (!allowedDurations(pair).includes(q.expiry)) throw new ApiError(400, "BAD_EXPIRY", "Expiry not available for this pair");
      const view = await analyse(pair, q.expiry);
      if (view) best = { pair, expiry: q.expiry, view };
    }
    if (!best) throw new ApiError(503, "UNAVAILABLE", "Not enough quotes yet");

    return json({
      assetId: best.pair.id,
      pair: best.pair.symbol,
      isOtc: isOtcPair(best.pair),
      expiry: best.expiry,
      payout: best.pair.payout,
      auto: q.assetId === "auto",
      ...best.view,
      issuedAt: Date.now(),
      validForSec: 30,
    });
  },
  { rateLimit: [20, 60_000] },
);
