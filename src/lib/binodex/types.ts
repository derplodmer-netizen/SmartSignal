/**
 * Binodex Broker API types.
 * Source: binodex-broker-api-ru.md + official reference terminal github.com/binodex/broker-web (src/lib/types.ts).
 * All Broker API fields are snake_case, amounts in USD, times in ms epoch.
 */

export interface BrokerBalance {
  available: number;
  held: number;
  total: number;
}

export interface BrokerLevel {
  code: string;
  rank: number;
}

/** GET /v1/broker/user */
export interface BrokerUser {
  id: number;
  level: BrokerLevel;
  min_trade_amount: number;
  real: BrokerBalance;
  demo: BrokerBalance;
}

/** `user` object returned by POST /v1/broker/oauth/token (documented fields + optional ones seen in broker-web). */
export interface BrokerAuthUser {
  id: number;
  email: string;
  is_partner_client: boolean;
  nickname?: string;
  country?: string | null;
  is_verified?: boolean;
  restrictions?: {
    is_islamic_account?: boolean;
    can_trade?: boolean;
    assets_disabled?: { otc: boolean; market: boolean; list: string[] };
  };
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "Bearer";
  expires_in: number;
}

export interface OAuthTokenResponse extends TokenPair {
  user: BrokerAuthUser;
  avatar?: string | null;
}

/** GET /v1/broker/pairs/binary */
export interface BinaryPair {
  id: number;
  symbol: string;
  is_otc?: boolean;
  type: string;
  digits: number;
  payout: number;
  max_payout: number;
  min_timeframe: number;
  max_timeframe: number;
  scheduled_until: number;
}

/** GET /v1/broker/chart → [time, open, high, low, close, volume?] */
export type Candle = [number, number, number, number, number, number?];

export type TradeAction = "up" | "down";

export interface BrokerOpenTrade {
  id: number;
  asset_id: number;
  action: TradeAction;
  amount: number;
  payout: number;
  potential_profit: number;
  open_price: number;
  open_timestamp: number;
  close_timestamp: number;
  is_demo?: boolean;
  source?: "api" | "platform";
  broker_client_id?: string | null;
  symbol?: string;
}

export interface BrokerClosedTrade {
  id: number;
  asset_id: number;
  action: TradeAction;
  amount: number;
  payout: number;
  profit: number;
  open_price: number;
  open_timestamp: number;
  close_price: number;
  close_timestamp: number;
  is_demo?: boolean;
  source?: "api" | "platform";
  broker_client_id?: string | null;
  symbol?: string;
}

/** POST /v1/broker/widget-sessions */
export interface WidgetSession {
  session: string;
  expires_in: number;
  widget_url?: string;
  widget_origin?: string;
  region?: "ru" | "global";
  geo?: "ru" | "global" | "unknown";
  widget_origins?: string[];
  api_base?: string;
  api_bases?: string[];
  pay_api?: boolean;
}

/** GET /v1/broker/user/payments/{payment_id} */
export interface BrokerPayment {
  id: number;
  type: "deposit" | "withdrawal";
  status: "pending" | "processing" | "completed" | "failed" | "cancelled" | "refund_pending" | "refunded";
  sum: number;
  timestamp: number;
}

/** Partner API GET /v1/partner-api/stats/trader/{id} (inside `data` envelope) */
export interface PartnerTraderStats {
  uid: number;
  balance?: string;
  regRate?: string;
  lastActive?: string;
  depositsCount?: number;
  deals?: number;
  country?: string;
  links?: { type: "partner" | "company"; region: string; name: string | null; url: string };
}
