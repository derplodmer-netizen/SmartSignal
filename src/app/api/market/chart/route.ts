import { z } from "zod";
import { json, route } from "@/lib/api";
import { getCandles } from "@/lib/binodex/market";

export const dynamic = "force-dynamic";

const query = z.object({
  assetId: z.coerce.number().int().positive(),
  interval: z.enum(["5s", "15s", "30s", "1m", "5m", "15m"]).default("1m"),
  limit: z.coerce.number().int().min(10).max(500).default(120),
});

/** Candles from GET /v1/broker/chart (quotes for the terminal chart). */
export const GET = route(
  async (req) => {
    const sp = new URL(req.url).searchParams;
    const q = query.parse({ assetId: sp.get("assetId"), interval: sp.get("interval") ?? undefined, limit: sp.get("limit") ?? undefined });
    const candles = await getCandles(q.assetId, q.interval, q.limit);
    return json({ candles });
  },
  { rateLimit: [60, 60_000] },
);
