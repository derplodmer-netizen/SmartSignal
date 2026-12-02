import { json, requireUser, route } from "@/lib/api";
import { getBrokerTrades } from "@/lib/binodex/market";
import { withUserToken } from "@/lib/binodex/tokens";

export const dynamic = "force-dynamic";

/** Open positions / closed trades straight from Binodex (GET /v1/broker/user/trades). */
export const GET = route(async (req) => {
  const user = await requireUser();
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status") === "closed" ? "closed" : "open";
  const demo = sp.get("demo");
  const trades = await withUserToken(user.id, (token) =>
    getBrokerTrades(token, { status, isDemo: demo === null ? undefined : demo === "true", limit: 50 }),
  );
  return json({ status, trades });
});
