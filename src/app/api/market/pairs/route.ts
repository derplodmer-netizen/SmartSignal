import { json, route } from "@/lib/api";
import { allowedDurations, getBinaryPairs } from "@/lib/binodex/market";

export const dynamic = "force-dynamic";

/** Binary pairs from GET /v1/broker/pairs/binary (public market data). */
export const GET = route(
  async () => {
    const pairs = await getBinaryPairs();
    return json({
      pairs: pairs.map((p) => ({
        id: p.id,
        symbol: p.symbol,
        type: p.type,
        isOtc: Boolean(p.is_otc),
        payout: p.payout,
        digits: p.digits,
        durations: allowedDurations(p),
        open: !p.scheduled_until || p.scheduled_until > Date.now(),
      })),
    });
  },
  { rateLimit: [30, 60_000] },
);
