import { describe, expect, it } from "vitest";
import { checkRiskLimits, outcomeOf, preflight, type PreflightContext } from "@/lib/services/trading";
import { decideAccess } from "@/lib/services/access";
import { statusOnPublish } from "@/lib/services/signals";
import { BrokerRestTradingAdapter, DryRunTradingAdapter, mapTradeError } from "@/lib/binodex/trading-adapter";
import { BrokerApiError } from "@/lib/binodex/http";
import { buildTradeLink } from "@/lib/binodex/links";
import { allowedDurations } from "@/lib/binodex/market";
import { autoTradingSchema, DEFAULT_RISK, developerLoginSchema, signalSchema } from "@/lib/validation";
import { safeEqual } from "@/lib/crypto";
import { mockFetch } from "./helpers";

const ctx: PreflightContext = {
  accessStatus: "ACTIVE",
  connectionStatus: "CONNECTED",
  tradingPermission: "UNKNOWN",
  canTrade: null,
  autoTradingBlocked: false,
  signalsAllowed: true,
  allowManagedTrading: false,
  tokenBalance: 10,
};
const settings = { tradingAccessActivated: true, tokensPerTrade: 1, minTokenBalanceForTrade: 2 };

describe("11. Blocking a user", () => {
  it("blocked / suspended users cannot trade and automatic checks never unblock them", () => {
    expect(preflight("SIGNAL", { ...ctx, accessStatus: "BLOCKED" }, settings)?.code).toBe("ACCESS_BLOCKED");
    expect(preflight("AUTO", { ...ctx, accessStatus: "SUSPENDED" }, settings)?.code).toBe("ACCESS_SUSPENDED");
    expect(decideAccess("BLOCKED", "VERIFIED")).toBe("BLOCKED");
    expect(decideAccess("SUSPENDED", "VERIFIED")).toBe("SUSPENDED");
  });
  it("managed trading requires the user's explicit consent", () => {
    expect(preflight("MANAGED", ctx, settings)?.code).toBe("NO_CONSENT");
    expect(preflight("MANAGED", { ...ctx, allowManagedTrading: true }, settings)).toBeNull();
  });
});

describe("12. Developer Panel access", () => {
  it("password is compared on the server in constant time; empty input rejected by validation", () => {
    expect(safeEqual("correct horse battery", "correct horse battery")).toBe(true);
    expect(safeEqual("correct horse battery", "correct horse batterY")).toBe(false);
    expect(developerLoginSchema.safeParse({ password: "" }).success).toBe(false);
  });
});

describe("13. Signal creation", () => {
  it("validates fields and computes status on publish", () => {
    expect(signalSchema.safeParse({ pair: "EUR/USD-OTC", direction: "UP", expiry: 60 }).success).toBe(true);
    expect(signalSchema.safeParse({ pair: "EUR/USD-OTC", direction: "SIDEWAYS", expiry: 60 }).success).toBe(false);
    expect(signalSchema.safeParse({ pair: "EUR/USD-OTC", direction: "UP", expiry: 5 }).success).toBe(false);
    const now = new Date("2026-01-01T10:00:00Z");
    expect(statusOnPublish(null, now)).toBe("ACTIVE");
    expect(statusOnPublish(new Date("2026-01-01T10:05:00Z"), now)).toBe("PENDING");
  });
});

describe("14. Stopping auto trading / limits", () => {
  it("stop action needs no risk acceptance; start does", () => {
    expect(autoTradingSchema.parse({ action: "stop" }).action).toBe("stop");
    expect(autoTradingSchema.safeParse({ action: "pause" }).success).toBe(false);
  });
  it("auto trades are refused when blocked or limits are hit", () => {
    expect(preflight("AUTO", { ...ctx, autoTradingBlocked: true }, settings)?.code).toBe("AUTO_BLOCKED");
    const risk = { ...DEFAULT_RISK, maxTradesPerDay: 2, dailyLossLimit: 5, maxRiskAmount: 3, pairs: ["EUR/USD-OTC"] };
    const intent = { pair: "EUR/USD-OTC", expiry: 60, amount: 1 };
    expect(checkRiskLimits(risk, { tradesToday: 2, lossToday: 0, openExposure: 0 }, intent)?.code).toBe("MAX_TRADES");
    expect(checkRiskLimits(risk, { tradesToday: 0, lossToday: 5, openExposure: 0 }, intent)?.code).toBe("DAILY_LOSS_LIMIT");
    expect(checkRiskLimits(risk, { tradesToday: 0, lossToday: 0, openExposure: 2.5 }, intent)?.code).toBe("MAX_RISK");
    expect(checkRiskLimits(risk, { tradesToday: 0, lossToday: 0, openExposure: 0 }, { ...intent, pair: "GBP/USD" })?.code).toBe("PAIR_FILTERED");
    expect(checkRiskLimits(risk, { tradesToday: 0, lossToday: 0, openExposure: 0 }, intent)).toBeNull();
  });
  it("tokens and platform activation are required", () => {
    expect(preflight("SIGNAL", { ...ctx, tokenBalance: 1 }, settings)?.code).toBe("INSUFFICIENT_TOKENS");
    expect(preflight("SIGNAL", ctx, { ...settings, tradingAccessActivated: false })?.code).toBe("TRADING_NOT_ENABLED");
  });
});

describe("15. Trading API errors", () => {
  it("maps Binodex responses", () => {
    expect(mapTradeError(new BrokerApiError("forbidden", 403)).code).toBe("TRADING_NOT_ENABLED");
    expect(mapTradeError(new BrokerApiError("unauth", 401)).code).toBe("UNAUTHORIZED");
    expect(mapTradeError(new BrokerApiError("slow down", 429)).code).toBe("RATE_LIMITED");
    expect(mapTradeError(new BrokerApiError("Insufficient balance", 400)).code).toBe("INSUFFICIENT_FUNDS");
    expect(mapTradeError(new BrokerApiError("bad", 422)).code).toBe("VALIDATION");
    expect(mapTradeError(new BrokerApiError("down", 503)).code).toBe("UNAVAILABLE");
    expect(mapTradeError(new BrokerApiError("net", 0)).code).toBe("UNAVAILABLE");
  });
  it("adapter sends the documented body and requires a confirmed trade id", async () => {
    const ok = mockFetch(200, { id: 77, asset_id: 5, action: "up", amount: 1, payout: 82, open_price: 1.1, open_timestamp: 1, close_timestamp: 61 });
    const r = await new BrokerRestTradingAdapter(ok.fetch).openTrade("T", { assetId: 5, amount: 1, action: "up", durationSec: 60, isDemo: true });
    expect(r.ok).toBe(true);
    expect(ok.calls[0].url).toBe("https://broker.test/v1/broker/user/trades");
    expect(JSON.parse(String(ok.calls[0].init.body))).toEqual({ asset_id: 5, amount: 1, action: "up", duration: 60, is_demo: true });

    const noId = mockFetch(200, { status: "queued" });
    expect((await new BrokerRestTradingAdapter(noId.fetch).openTrade("T", { assetId: 5, amount: 1, action: "up", durationSec: 60, isDemo: true })).ok).toBe(false);

    const denied = mockFetch(403, { error: { message: "Trading is not enabled" } });
    const d = await new BrokerRestTradingAdapter(denied.fetch).openTrade("T", { assetId: 5, amount: 1, action: "down", durationSec: 60, isDemo: false });
    expect(d).toMatchObject({ ok: false, code: "TRADING_NOT_ENABLED" });
  });
  it("DEMO mode never pretends a trade was opened", async () => {
    expect(await new DryRunTradingAdapter().openTrade()).toMatchObject({ ok: false, code: "DRY_RUN" });
  });
  it("settles outcomes from prices", () => {
    expect(outcomeOf({ action: "up", open_price: 1, close_price: 1.1, profit: 0.82, amount: 1 })).toEqual({ status: "WON", result: 0.82 });
    expect(outcomeOf({ action: "up", open_price: 1, close_price: 0.9, profit: 0, amount: 1 })).toEqual({ status: "LOST", result: -1 });
    expect(outcomeOf({ action: "down", open_price: 1, close_price: 1, profit: 0, amount: 1 }).status).toBe("DRAW");
  });
  it("trade link only pre-configures the terminal (official parameters)", () => {
    const url = new URL(buildTradeLink({ platformUrl: "https://binodex.app", refCode: "R", pair: "EUR/USD-OTC", expirySec: 10, amount: 5, account: "demo" }));
    expect(url.searchParams.get("pair")).toBe("EUR_USD-OTC");
    expect(url.searchParams.get("expiry")).toBe("30");
    expect(url.searchParams.get("account")).toBe("demo");
    expect(url.searchParams.get("r")).toBe("R");
  });
  it("durations follow the official terminal ladder", () => {
    expect(allowedDurations({ is_otc: true, min_timeframe: 15, max_timeframe: 300 })).toEqual([15, 30, 60, 120, 180, 240, 300]);
    expect(allowedDurations({ is_otc: false, min_timeframe: 60, max_timeframe: 3600 })[0]).toBe(60);
  });
});

describe("Demo trading locked until the first deposit", () => {
  it("blocks DEMO trades while locked, allows REAL and unlocked DEMO", () => {
    expect(preflight("SIGNAL", { ...ctx, isDemo: true, demoLocked: true }, settings)?.code).toBe("DEMO_LOCKED");
    expect(preflight("AUTO", { ...ctx, isDemo: true, demoLocked: true }, settings)?.code).toBe("DEMO_LOCKED");
    expect(preflight("SIGNAL", { ...ctx, isDemo: false, demoLocked: true }, settings)).toBeNull();
    expect(preflight("SIGNAL", { ...ctx, isDemo: true, demoLocked: false }, settings)).toBeNull();
  });
});
