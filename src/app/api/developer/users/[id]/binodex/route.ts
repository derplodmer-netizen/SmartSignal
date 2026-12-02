import { json, param, requireDeveloper, route } from "@/lib/api";
import { getBrokerTrades, getBrokerUser } from "@/lib/binodex/market";
import { ReauthRequiredError, withUserToken } from "@/lib/binodex/tokens";
import { BrokerApiError } from "@/lib/binodex/http";

export const dynamic = "force-dynamic";

/** Connection check + open positions of a user (read-only Broker API calls with the user's token). */
export const GET = route(async (_req, ctx) => {
  await requireDeveloper();
  const userId = await param(ctx, "id");
  try {
    const data = await withUserToken(userId, async (token) => {
      const [account, open] = await Promise.all([getBrokerUser(token), getBrokerTrades(token, { status: "open", limit: 50 })]);
      return { account, open };
    });
    return json({ connected: true, balances: { real: data.account.real, demo: data.account.demo }, openTrades: data.open });
  } catch (error) {
    if (error instanceof ReauthRequiredError) return json({ connected: false, reason: "REAUTH_REQUIRED" });
    if (error instanceof BrokerApiError) return json({ connected: false, reason: error.code ?? `HTTP_${error.status}` });
    throw error;
  }
});
