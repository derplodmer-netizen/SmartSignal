import { ApiError, json, param, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { parseRisk } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** User card: profile, balance, deposits, debits, trades, access, mode, admin history. Tokens are never exposed. */
export const GET = route(async (_req, ctx) => {
  await requireDeveloper();
  const id = await param(ctx, "id");
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      tokenBalance: true,
      settings: true,
      binodexAccount: {
        select: { connectionStatus: true, tradingPermission: true, canTrade: true, tokenExpiresAt: true, lastSyncAt: true, lastError: true },
      },
    },
  });
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found");
  const [payments, tokenTxs, trades, audit, commands, activity] = await Promise.all([
    prisma.payment.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.tokenTransaction.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.trade.findMany({ where: { userId: id }, orderBy: { openedAt: "desc" }, take: 100 }),
    prisma.adminAuditLog.findMany({ where: { targetUserId: id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.tradingCommand.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.activityLog.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  return json({
    user: {
      id: user.id,
      binodexUserId: user.binodexUserId,
      email: user.email,
      username: user.username,
      language: user.language,
      role: user.role,
      accessStatus: user.accessStatus,
      accessReason: user.accessReason,
      isPartnerClient: user.isPartnerClient,
      referralVerifiedAt: user.referralVerifiedAt,
      referralCheckedAt: user.referralCheckedAt,
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt,
      tokenBalance: user.tokenBalance?.balance ?? 0,
      settings: user.settings ? { ...user.settings, riskSettings: parseRisk(user.settings.riskSettings) } : null,
      binodex: user.binodexAccount,
    },
    payments: payments.map((p) => ({ ...p, amountUsd: Number(p.amountUsd), tokensPerUsd: Number(p.tokensPerUsd) })),
    tokenTxs,
    trades: trades.map((t) => ({ ...t, amount: Number(t.amount), result: t.result === null ? null : Number(t.result), payout: t.payout === null ? null : Number(t.payout), openPrice: null, closePrice: null })),
    audit,
    commands,
    activity,
  });
});
