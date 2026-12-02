import { BrokerApiError, brokerFetch, type FetchImpl } from "./http";
import type { BrokerOpenTrade, TradeAction } from "./types";

/**
 * BinodexTradingAdapter — the single place where real trades are sent.
 *
 * Confirmed route (official reference terminal github.com/binodex/broker-web, src/app/api/trades/route.ts
 * and src/hooks/use-broker-socket.ts): POST /v1/broker/user/trades
 *   body: { asset_id, amount, action: "up" | "down", duration (seconds), is_demo }
 *   200 → open trade object { id, asset_id, action, amount, payout, open_price, open_timestamp, close_timestamp, ... }
 *
 * Trading is a SEPARATE permission issued by the Binodex team. Until it is granted the API answers with
 * an error (403), and the adapter reports TRADING_NOT_ENABLED. Nothing is ever simulated as a real trade.
 */

export interface OpenTradeRequest {
  assetId: number;
  amount: number;
  action: TradeAction;
  durationSec: number;
  isDemo: boolean;
}

export type OpenTradeResult =
  | { ok: true; trade: BrokerOpenTrade }
  | {
      ok: false;
      code:
        | "TRADING_NOT_ENABLED"
        | "UNAUTHORIZED"
        | "VALIDATION"
        | "RATE_LIMITED"
        | "INSUFFICIENT_FUNDS"
        | "UNAVAILABLE"
        | "DRY_RUN"
        | "UNKNOWN";
      message: string;
      status?: number;
    };

export interface BinodexTradingAdapter {
  readonly name: string;
  openTrade(token: string, req: OpenTradeRequest): Promise<OpenTradeResult>;
}

export function mapTradeError(error: unknown): Extract<OpenTradeResult, { ok: false }> {
  if (error instanceof BrokerApiError) {
    const text = `${error.code ?? ""} ${error.message}`.toLowerCase();
    if (error.status === 403) return { ok: false, code: "TRADING_NOT_ENABLED", message: error.message, status: 403 };
    if (error.status === 401) return { ok: false, code: "UNAUTHORIZED", message: error.message, status: 401 };
    if (error.status === 429) return { ok: false, code: "RATE_LIMITED", message: error.message, status: 429 };
    if (error.status === 400 || error.status === 422) {
      if (text.includes("balance") || text.includes("insufficient"))
        return { ok: false, code: "INSUFFICIENT_FUNDS", message: error.message, status: error.status };
      return { ok: false, code: "VALIDATION", message: error.message, status: error.status };
    }
    if (error.status === 0 || error.status >= 500)
      return { ok: false, code: "UNAVAILABLE", message: error.message, status: error.status };
    return { ok: false, code: "UNKNOWN", message: error.message, status: error.status };
  }
  return { ok: false, code: "UNKNOWN", message: error instanceof Error ? error.message : "Unknown error" };
}

export class BrokerRestTradingAdapter implements BinodexTradingAdapter {
  readonly name = "broker-rest";
  constructor(private fetchImpl?: FetchImpl) {}

  async openTrade(token: string, req: OpenTradeRequest): Promise<OpenTradeResult> {
    try {
      const trade = await brokerFetch<BrokerOpenTrade>("/broker/user/trades", {
        method: "POST",
        token,
        fetchImpl: this.fetchImpl,
        body: {
          asset_id: req.assetId,
          amount: req.amount,
          action: req.action,
          duration: req.durationSec,
          is_demo: req.isDemo,
        },
      });
      if (!trade || typeof trade.id !== "number") {
        return { ok: false, code: "UNKNOWN", message: "Binodex did not confirm the trade (no trade id in response)" };
      }
      return { ok: true, trade };
    } catch (error) {
      return mapTradeError(error);
    }
  }
}

/** DEMO_MODE adapter: validates the whole flow but never sends anything and never pretends a trade was opened. */
export class DryRunTradingAdapter implements BinodexTradingAdapter {
  readonly name = "dry-run";
  async openTrade(): Promise<OpenTradeResult> {
    return { ok: false, code: "DRY_RUN", message: "DEMO mode: all checks passed, the trade was NOT sent to Binodex" };
  }
}

export function createTradingAdapter(demoMode: boolean): BinodexTradingAdapter {
  return demoMode ? new DryRunTradingAdapter() : new BrokerRestTradingAdapter();
}
