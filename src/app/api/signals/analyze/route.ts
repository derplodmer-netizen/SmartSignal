import { z } from "zod";
import { ApiError, json, requireActiveUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { allowedDurations, findPair, getCandles } from "@/lib/binodex/market";
import { analyzeNow } from "@/lib/signals/strategy";

export const dynamic = "force-dynamic";

const query = z.object({
  assetId: z.coerce.number().int().positive(),
  expiry: z.coerce.number().int().min(5).max(86_400),
});

/**
 * SIGNAL TRADING: the user picks a pair and an expiry, the site analyses current Binodex quotes
 * and returns a direction. Nothing is traded here — the user opens the trade himself.
 */
export const GET = route(
  async (req) => {
    const user = await requireActiveUser();
    const settings = await prisma.userSettings.findUnique({ where: { userId: user.id }, select: { signalsAllowed: true } });
    if (settings && !settings.signalsAllowed) throw new ApiError(403, "SIGNALS_DENIED", "Signals are not allowed for this user");
    const sp = new URL(req.url).searchParams;
    const q = query.parse({ assetId: sp.get("assetId"), expiry: sp.get("expiry") });
    const pair = await findPair(q.assetId);
    if (!pair) throw new ApiError(404, "UNKNOWN_PAIR", "Unknown pair");
    if (!allowedDurations(pair).includes(q.expiry)) throw new ApiError(400, "BAD_EXPIRY", "Expiry not available for this pair");

    // Candle size follows the expiry: short trades read 1-minute candles, long ones 5-minute.
    const interval = q.expiry <= 300 ? "1m" : "5m";
    const intervalMs = interval === "1m" ? 60_000 : 300_000;
    const candles = await getCandles(pair.id, interval, 80);
    const view = analyzeNow(candles, { intervalMs });
    if (!view) throw new ApiError(503, "UNAVAILABLE", "Not enough quotes for this pair yet");
    return json({
      assetId: pair.id,
      pair: pair.symbol,
      expiry: q.expiry,
      payout: pair.payout,
      interval,
      ...view,
      issuedAt: Date.now(),
      validForSec: 30,
    });
  },
  { rateLimit: [20, 60_000] },
);
