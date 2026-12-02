import { json, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getPlatformSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

/** Internal token balance + full history (credits and debits with reasons). */
export const GET = route(async (req) => {
  const user = await requireUser();
  const type = new URL(req.url).searchParams.get("type");
  const settings = await getPlatformSettings();
  const txs = await prisma.tokenTransaction.findMany({
    where: {
      userId: user.id,
      ...(type === "credit" ? { amount: { gt: 0 } } : type === "debit" ? { amount: { lt: 0 } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return json({
    balance: user.tokenBalance?.balance ?? 0,
    rates: {
      tokensPerUsd: settings.tokensPerUsd,
      minDepositUsd: settings.minDepositUsd,
      tokensPerTrade: settings.tokensPerTrade,
      minTokenBalanceForTrade: settings.minTokenBalanceForTrade,
    },
    transactions: txs,
  });
});
