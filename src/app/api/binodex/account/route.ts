import { json, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getBrokerUser } from "@/lib/binodex/market";
import { withUserToken } from "@/lib/binodex/tokens";

export const dynamic = "force-dynamic";

/** Real Binodex balances (GET /v1/broker/user). Separate from internal Smart Signal tokens. */
export const GET = route(async () => {
  const user = await requireUser();
  const data = await withUserToken(user.id, (token) => getBrokerUser(token));
  await prisma.binodexAccount.update({ where: { userId: user.id }, data: { lastSyncAt: new Date() } });
  return json({
    binodexUserId: data.id,
    level: data.level,
    minTradeAmount: data.min_trade_amount,
    real: data.real,
    demo: data.demo,
  });
});
