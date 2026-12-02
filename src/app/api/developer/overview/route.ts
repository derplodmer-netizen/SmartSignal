import { json, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getPlatformSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireDeveloper();
  const dayAgo = new Date(Date.now() - 86_400_000);
  const [users, active, pending, blocked, autoOn, trades24, openTrades, tokens, payments24, failed24, settings] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { accessStatus: "ACTIVE" } }),
    prisma.user.count({ where: { accessStatus: { in: ["PENDING_VERIFICATION", "NOT_REFERRAL"] } } }),
    prisma.user.count({ where: { accessStatus: { in: ["BLOCKED", "SUSPENDED"] } } }),
    prisma.userSettings.count({ where: { autoTradingEnabled: true } }),
    prisma.trade.count({ where: { openedAt: { gte: dayAgo } } }),
    prisma.trade.count({ where: { status: "OPEN" } }),
    prisma.tokenBalance.aggregate({ _sum: { balance: true } }),
    prisma.payment.count({ where: { createdAt: { gte: dayAgo } } }),
    prisma.tradingCommand.count({ where: { status: "FAILED", createdAt: { gte: dayAgo } } }),
    getPlatformSettings(true),
  ]);
  return json({
    users, active, pending, blocked, autoOn, trades24, openTrades,
    tokensInCirculation: tokens._sum.balance ?? 0,
    payments24, failed24,
    tradingAccessActivated: settings.tradingAccessActivated,
  });
});
