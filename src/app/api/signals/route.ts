import type { Prisma } from "@prisma/client";
import { json, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { buildTradeLink } from "@/lib/binodex/links";
import { signalWhereForUser } from "@/lib/services/signals";

export const dynamic = "force-dynamic";

/** Signal feed for the current user: ?scope=live|history&pair=… */
export const GET = route(async (req) => {
  const user = await requireUser();
  const sp = new URL(req.url).searchParams;
  const scope = sp.get("scope") === "history" ? "history" : "live";
  const pair = sp.get("pair");
  const where: Prisma.SignalWhereInput = {
    AND: [
      signalWhereForUser(user),
      scope === "live" ? { status: { in: ["PENDING", "ACTIVE"] } } : { status: { in: ["COMPLETED", "CANCELLED"] } },
      pair ? { pair } : {},
    ],
  };
  const signals = await prisma.signal.findMany({
    where,
    orderBy: { publishedAt: "desc" },
    take: scope === "live" ? 50 : 100,
    select: {
      id: true, assetId: true, pair: true, direction: true, expiry: true, comment: true,
      status: true, result: true, startAt: true, publishedAt: true, closedAt: true, source: true,
    },
  });
  const account = user.settings?.accountType === "REAL" ? "real" : "demo";
  const amount = (user.settings?.riskSettings as { amount?: number } | null)?.amount;
  return json({
    signalsAllowed: user.settings?.signalsAllowed ?? true,
    signals: signals.map((s) => ({
      ...s,
      // Official Binodex link that PRE-CONFIGURES the terminal. It does not open a trade.
      tradeLink: buildTradeLink({
        platformUrl: env.broker.platformUrl,
        refCode: env.broker.refCode || undefined,
        pair: s.pair,
        expirySec: s.expiry,
        amount,
        account,
      }),
    })),
  });
});
