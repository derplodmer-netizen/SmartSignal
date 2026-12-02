import { json, route } from "@/lib/api";
import { demoFeed } from "@/lib/demo-feed";
import { getPlatformSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

/** Public DEMO feed: generated trades, clearly labeled. No user data is read. */
export const GET = route(
  async (req) => {
    const settings = await getPlatformSettings();
    const cfg = settings.demoFeed;
    if (!cfg.enabled) return json({ enabled: false, items: [] });
    const count = Math.min(40, Math.max(1, Number(new URL(req.url).searchParams.get("count") ?? 20) || 20));
    return json({ enabled: true, intervalSec: cfg.intervalSec, demo: true, items: demoFeed(cfg, count) });
  },
  { rateLimit: [60, 60_000] },
);
