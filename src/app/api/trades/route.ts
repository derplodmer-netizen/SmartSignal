import type { Prisma } from "@prisma/client";
import { ApiError, json, readJson, requireActiveUser, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { findPair, allowedDurations } from "@/lib/binodex/market";
import { executeTrade } from "@/lib/services/trading";
import { manualTradeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Trade history stored in PostgreSQL, with filters: all | won | lost | auto | manual. */
export const GET = route(async (req) => {
  const user = await requireUser();
  const sp = new URL(req.url).searchParams;
  const filter = sp.get("filter") ?? "all";
  const page = Math.max(0, Number(sp.get("page") ?? 0) || 0);
  const where: Prisma.TradeWhereInput = { userId: user.id };
  if (filter === "won") where.status = "WON";
  if (filter === "lost") where.status = "LOST";
  if (filter === "auto") where.mode = "AUTO";
  if (filter === "manual") where.mode = { in: ["SIGNAL", "MANAGED"] };
  const [items, total, closed] = await Promise.all([
    prisma.trade.findMany({ where, orderBy: { openedAt: "desc" }, take: 25, skip: page * 25 }),
    prisma.trade.count({ where }),
    prisma.trade.findMany({
      where: { ...where, status: { in: ["WON", "LOST", "DRAW"] } },
      orderBy: { closedAt: "asc" },
      select: { closedAt: true, result: true },
      take: 1000,
    }),
  ]);
  let cumulative = 0;
  const series = closed.map((t) => {
    cumulative += Number(t.result ?? 0);
    return { t: t.closedAt?.toISOString() ?? null, value: Math.round(cumulative * 100) / 100 };
  });
  return json({
    total,
    page,
    items: items.map((t) => ({
      ...t,
      amount: Number(t.amount),
      result: t.result === null ? null : Number(t.result),
      payout: t.payout === null ? null : Number(t.payout),
      openPrice: t.openPrice === null ? null : Number(t.openPrice),
      closePrice: t.closePrice === null ? null : Number(t.closePrice),
    })),
    series,
  });
});

/**
 * Manual trade (SIGNAL TRADING) through the confirmed Binodex API.
 * The client sends a UUID commandId generated once per click → retries never open a second trade.
 */
export const POST = route(
  async (req) => {
    const user = await requireActiveUser();
    const body = manualTradeSchema.parse(await readJson(req));
    const pair = await findPair(body.assetId);
    if (!pair) throw new ApiError(400, "UNKNOWN_PAIR", "Pair is not available");
    if (!allowedDurations(pair).includes(body.expiry)) throw new ApiError(400, "BAD_EXPIRY", "Expiry not allowed for this pair");
    if (body.signalId) {
      const signal = await prisma.signal.findUnique({ where: { id: body.signalId } });
      if (!signal || signal.status !== "ACTIVE") throw new ApiError(409, "SIGNAL_NOT_ACTIVE", "Signal is not active");
    }
    const outcome = await executeTrade({
      commandId: `manual:${user.id}:${body.commandId}`,
      userId: user.id,
      source: "SIGNAL",
      signalId: body.signalId ?? null,
      assetId: pair.id,
      pair: pair.symbol,
      direction: body.direction,
      expiry: body.expiry,
      amount: body.amount,
    });
    return json(outcome, outcome.status === "SUCCEEDED" || outcome.status === "DUPLICATE" ? 200 : 422);
  },
  { rateLimit: [20, 60_000] },
);
