import { isDemoLocked } from "./payments";
import { Prisma, type CommandSource, type TradeMode } from "@prisma/client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { createTradingAdapter, type BinodexTradingAdapter } from "@/lib/binodex/trading-adapter";
import { ReauthRequiredError, withUserToken } from "@/lib/binodex/tokens";
import { getBrokerTrades } from "@/lib/binodex/market";
import type { BrokerClosedTrade } from "@/lib/binodex/types";
import { parseRisk, type RiskSettings } from "@/lib/validation";
import { applyTokenChangeTx, InsufficientTokensError } from "./tokens";
import { getPlatformSettings, type PlatformSettings } from "./settings";
import { activity } from "./journal";

/**
 * Trade execution pipeline (AUTO, SIGNAL, MANAGED):
 *  1. TradingCommand with UNIQUE commandId  → repeated command = no second execution
 *  2. preflight: access, connection, trading permission, user consent, token balance, risk limits
 *  3. PENDING → EXECUTING via conditional update (only one worker/request can claim it)
 *  4. BinodexTradingAdapter.openTrade (real Binodex response required)
 *  5. on confirmed trade: Trade row + token debit in ONE transaction (debit only for success)
 */

export interface TradeIntent {
  commandId: string;
  userId: string;
  source: CommandSource;
  signalId?: string | null;
  batchId?: string | null;
  assetId: number;
  pair: string;
  direction: "UP" | "DOWN";
  expiry: number;
  amount: number;
}

export type TradeOutcome =
  | { status: "SUCCEEDED"; tradeId: string; binodexTradeId: string; tokensUsed: number }
  | { status: "FAILED" | "SKIPPED"; code: string; message: string }
  | { status: "DUPLICATE"; previous: string };

export interface PreflightContext {
  accessStatus: string;
  connectionStatus: string | null;
  tradingPermission: string | null;
  canTrade: boolean | null;
  autoTradingBlocked: boolean;
  signalsAllowed: boolean;
  allowManagedTrading: boolean;
  tokenBalance: number;
  /** The trade goes to the DEMO account. */
  isDemo?: boolean;
  /** DEMO trading is locked until the first deposit. */
  demoLocked?: boolean;
}

/** Pure preflight checks (unit-tested). Returns null when the trade may proceed. */
export function preflight(
  source: CommandSource,
  ctx: PreflightContext,
  settings: Pick<PlatformSettings, "tradingAccessActivated" | "tokensPerTrade" | "minTokenBalanceForTrade">,
): { code: string; message: string } | null {
  if (ctx.accessStatus !== "ACTIVE") return { code: "ACCESS_" + ctx.accessStatus, message: "Platform access is not active" };
  if (ctx.connectionStatus !== "CONNECTED") return { code: "NOT_CONNECTED", message: "Binodex account is not connected" };
  if (!settings.tradingAccessActivated)
    return { code: "TRADING_NOT_ENABLED", message: "Binodex trading access is not activated for the platform yet" };
  if (ctx.tradingPermission === "DENIED") return { code: "TRADING_NOT_ENABLED", message: "Binodex rejected trading for this account" };
  if (ctx.canTrade === false) return { code: "ACCOUNT_CANNOT_TRADE", message: "Binodex restricts trading for this account" };
  if (source === "AUTO" && ctx.autoTradingBlocked) return { code: "AUTO_BLOCKED", message: "Auto trading is blocked for this user" };
  if (source === "SIGNAL" && !ctx.signalsAllowed) return { code: "SIGNALS_DENIED", message: "Signals are not allowed for this user" };
  if (source === "MANAGED" && !ctx.allowManagedTrading)
    return { code: "NO_CONSENT", message: "User has not allowed managed trading" };
  if (ctx.isDemo && ctx.demoLocked) return { code: "DEMO_LOCKED", message: "Demo trading opens after the first deposit" };
  const needed = Math.max(settings.minTokenBalanceForTrade, settings.tokensPerTrade);
  if (ctx.tokenBalance < needed) return { code: "INSUFFICIENT_TOKENS", message: `At least ${needed} tokens required` };
  return null;
}

export interface RiskState {
  tradesToday: number;
  lossToday: number; // positive number = money lost today (closed trades)
  openExposure: number; // sum of amounts of open trades
}

/** Pure risk-limit check for AUTO trading (unit-tested). */
export function checkRiskLimits(
  risk: RiskSettings,
  state: RiskState,
  intent: Pick<TradeIntent, "pair" | "expiry" | "amount">,
): { code: string; message: string } | null {
  if (risk.pairs.length && !risk.pairs.includes(intent.pair)) return { code: "PAIR_FILTERED", message: "Pair not selected" };
  if (risk.expiries.length && !risk.expiries.includes(intent.expiry)) return { code: "EXPIRY_FILTERED", message: "Expiry not selected" };
  if (state.tradesToday >= risk.maxTradesPerDay) return { code: "MAX_TRADES", message: "Daily trade limit reached" };
  if (state.lossToday >= risk.dailyLossLimit) return { code: "DAILY_LOSS_LIMIT", message: "Daily loss limit reached" };
  if (state.openExposure + intent.amount > risk.maxRiskAmount) return { code: "MAX_RISK", message: "Max risk amount exceeded" };
  return null;
}

export async function loadRiskState(userId: string, isDemo: boolean): Promise<RiskState> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const [tradesToday, closed, open] = await Promise.all([
    prisma.trade.count({ where: { userId, isDemo, mode: "AUTO", openedAt: { gte: start } } }),
    prisma.trade.aggregate({ where: { userId, isDemo, closedAt: { gte: start }, status: "LOST" }, _sum: { result: true } }),
    prisma.trade.aggregate({ where: { userId, isDemo, status: "OPEN" }, _sum: { amount: true } }),
  ]);
  return {
    tradesToday,
    lossToday: Math.abs(Number(closed._sum.result ?? 0)),
    openExposure: Number(open._sum.amount ?? 0),
  };
}

const modeOf: Record<CommandSource, TradeMode> = { AUTO: "AUTO", SIGNAL: "SIGNAL", MANAGED: "MANAGED" };

export async function executeTrade(
  intent: TradeIntent,
  adapter: BinodexTradingAdapter = createTradingAdapter(env.demoMode),
): Promise<TradeOutcome> {
  // 1. Idempotency: the command can exist only once.
  try {
    await prisma.tradingCommand.create({
      data: {
        commandId: intent.commandId,
        batchId: intent.batchId ?? null,
        userId: intent.userId,
        source: intent.source,
        payload: { ...intent } as never,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const prev = await prisma.tradingCommand.findUnique({ where: { commandId: intent.commandId } });
      return { status: "DUPLICATE", previous: prev?.status ?? "UNKNOWN" };
    }
    throw error;
  }

  const finish = async (status: "FAILED" | "SKIPPED", code: string, message: string): Promise<TradeOutcome> => {
    await prisma.tradingCommand.update({
      where: { commandId: intent.commandId },
      data: { status, error: `${code}: ${message}`.slice(0, 500), executedAt: new Date() },
    });
    await activity(intent.userId, `TRADE_${status}`, `${intent.pair} ${intent.direction} ${intent.expiry}s: ${code}`, {
      commandId: intent.commandId,
      source: intent.source,
    });
    return { status, code, message };
  };

  // 2. Preflight
  const user = await prisma.user.findUnique({
    where: { id: intent.userId },
    include: { settings: true, binodexAccount: true, tokenBalance: true },
  });
  if (!user || !user.settings) return finish("SKIPPED", "NO_USER", "User not found");
  const settings = await getPlatformSettings();
  const isDemoAccount = user.settings.accountType === "DEMO";
  const demoLocked = isDemoAccount ? await isDemoLocked(user, settings.demoRequiresDeposit) : false;
  const blocked = preflight(
    intent.source,
    {
      accessStatus: user.accessStatus,
      connectionStatus: user.binodexAccount?.connectionStatus ?? null,
      tradingPermission: user.binodexAccount?.tradingPermission ?? null,
      canTrade: user.binodexAccount?.canTrade ?? null,
      autoTradingBlocked: user.settings.autoTradingBlocked,
      signalsAllowed: user.settings.signalsAllowed,
      allowManagedTrading: user.settings.allowManagedTrading,
      tokenBalance: user.tokenBalance?.balance ?? 0,
      isDemo: isDemoAccount,
      demoLocked,
    },
    settings,
  );
  if (blocked) return finish("SKIPPED", blocked.code, blocked.message);
  if (!(intent.amount > 0)) return finish("SKIPPED", "BAD_AMOUNT", "Amount must be positive");

  const isDemo = user.settings.accountType === "DEMO";
  if (intent.source === "AUTO") {
    const risk = parseRisk(user.settings.riskSettings);
    const limit = checkRiskLimits(risk, await loadRiskState(user.id, isDemo), intent);
    if (limit) return finish("SKIPPED", limit.code, limit.message);
  }

  // 3. Claim the command (prevents concurrent double execution).
  const claimed = await prisma.tradingCommand.updateMany({
    where: { commandId: intent.commandId, status: "PENDING" },
    data: { status: "EXECUTING" },
  });
  if (claimed.count !== 1) return { status: "DUPLICATE", previous: "EXECUTING" };

  // 4. Send to Binodex
  let result;
  try {
    result = await withUserToken(user.id, (token) =>
      adapter.openTrade(token, {
        assetId: intent.assetId,
        amount: intent.amount,
        action: intent.direction === "UP" ? "up" : "down",
        durationSec: intent.expiry,
        isDemo,
      }),
    );
  } catch (error) {
    if (error instanceof ReauthRequiredError) return finish("FAILED", "REAUTH_REQUIRED", error.message);
    return finish("FAILED", "UNKNOWN", error instanceof Error ? error.message : "error");
  }

  if (!result.ok) {
    if (result.code === "UNAUTHORIZED") {
      await prisma.binodexAccount.update({
        where: { userId: user.id },
        data: { connectionStatus: "EXPIRED", lastError: "401 on trade" },
      });
      return finish("FAILED", "REAUTH_REQUIRED", result.message);
    }
    if (result.code === "TRADING_NOT_ENABLED") {
      await prisma.binodexAccount.update({
        where: { userId: user.id },
        data: { tradingPermission: "DENIED", lastError: result.message.slice(0, 300) },
      });
    }
    return finish(result.code === "DRY_RUN" ? "SKIPPED" : "FAILED", result.code, result.message);
  }

  // 5. Record the confirmed trade and charge tokens atomically.
  const trade = result.trade;
  let tokensUsed = settings.tokensPerTrade;
  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.trade.create({
      data: {
        userId: user.id,
        binodexTradeId: String(trade.id),
        commandId: intent.commandId,
        signalId: intent.signalId ?? null,
        assetId: trade.asset_id ?? intent.assetId,
        pair: trade.symbol ?? intent.pair,
        direction: trade.action === "down" ? "DOWN" : "UP",
        expiry: intent.expiry,
        amount: new Prisma.Decimal(trade.amount ?? intent.amount),
        isDemo: trade.is_demo ?? isDemo,
        mode: modeOf[intent.source],
        payout: trade.payout != null ? new Prisma.Decimal(trade.payout) : null,
        openPrice: trade.open_price != null ? new Prisma.Decimal(trade.open_price) : null,
        openedAt: trade.open_timestamp ? new Date(trade.open_timestamp) : new Date(),
        expiresAt: trade.close_timestamp ? new Date(trade.close_timestamp) : new Date(Date.now() + intent.expiry * 1000),
        tokensUsed: 0,
      },
    });
    if (tokensUsed > 0) {
      try {
        await applyTokenChangeTx(tx, {
          userId: user.id,
          delta: -tokensUsed,
          type: "TRADE_USAGE",
          description: `Trade ${row.pair} ${row.direction} (${intent.source})`,
          referenceId: `trade:${intent.commandId}`,
        });
        await tx.trade.update({ where: { id: row.id }, data: { tokensUsed } });
      } catch (error) {
        if (!(error instanceof InsufficientTokensError)) throw error;
        tokensUsed = 0; // the trade is already open on Binodex; never go negative
      }
    }
    await tx.tradingCommand.update({
      where: { commandId: intent.commandId },
      data: { status: "SUCCEEDED", executedAt: new Date(), result: { binodexTradeId: trade.id, tradeId: row.id } },
    });
    return row;
  });
  await activity(user.id, "TRADE_OPENED", `${created.pair} ${created.direction} ${intent.expiry}s $${trade.amount}`, {
    binodexTradeId: trade.id,
    source: intent.source,
    demo: created.isDemo,
  });
  return { status: "SUCCEEDED", tradeId: created.id, binodexTradeId: String(trade.id), tokensUsed };
}

/** Binary option outcome from prices (UP wins if close > open, DOWN wins if close < open). */
export function outcomeOf(t: Pick<BrokerClosedTrade, "action" | "open_price" | "close_price" | "profit" | "amount">) {
  let status: "WON" | "LOST" | "DRAW";
  if (t.close_price === t.open_price) status = "DRAW";
  else if ((t.action === "up") === t.close_price > t.open_price) status = "WON";
  else status = "LOST";
  let result = Number(t.profit ?? 0);
  if (status === "LOST" && result >= 0) result = -Math.abs(Number(t.amount));
  if (status === "DRAW") result = 0;
  return { status, result };
}

/** Settle our OPEN trades from Binodex closed-trade history. Returns number of trades settled. */
export async function settleUserTrades(userId: string): Promise<number> {
  const open = await prisma.trade.findMany({
    where: { userId, status: "OPEN", binodexTradeId: { not: null }, expiresAt: { lte: new Date(Date.now() - 2000) } },
  });
  if (!open.length) return 0;
  const closed = (await withUserToken(userId, (token) => getBrokerTrades(token, { status: "closed", limit: 100 }))) as BrokerClosedTrade[];
  const byId = new Map(closed.map((t) => [String(t.id), t]));
  let settled = 0;
  for (const trade of open) {
    const c = byId.get(trade.binodexTradeId!);
    if (!c || c.close_price == null) continue;
    const { status, result } = outcomeOf(c);
    const updated = await prisma.trade.updateMany({
      where: { id: trade.id, status: "OPEN" },
      data: {
        status,
        result: new Prisma.Decimal(result),
        closePrice: new Prisma.Decimal(c.close_price),
        closedAt: c.close_timestamp ? new Date(c.close_timestamp) : new Date(),
      },
    });
    if (updated.count) {
      settled++;
      await activity(userId, "TRADE_CLOSED", `${trade.pair} ${status} ${result.toFixed(2)}`, { tradeId: trade.id });
    }
  }
  return settled;
}
