import { describe, expect, it } from "vitest";
import { brokerFetch } from "@/lib/binodex/http";
import { evaluateDeposit } from "@/lib/services/payments";
import { applyTokenChangeTx, InsufficientTokensError, tokensForUsd } from "@/lib/services/tokens";
import { fakeTokenTx, mockFetch } from "./helpers";

type Tx = Parameters<typeof applyTokenChangeTx>[0];

describe("5. Balance (GET /broker/user)", () => {
  it("sends the user's bearer token to the Broker API", async () => {
    const m = mockFetch(200, { id: 1, level: { code: "x", rank: 1 }, min_trade_amount: 1, real: { available: 5, held: 0, total: 5 }, demo: { available: 10000, held: 0, total: 10000 } });
    const user = await brokerFetch<{ real: { available: number } }>("/broker/user", { token: "USER", fetchImpl: m.fetch });
    expect(user.real.available).toBe(5);
    expect((m.calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer USER");
  });
});

describe("6. Payment widget session", () => {
  it("POST /broker/widget-sessions with origin, mode=deposit and user_ip", async () => {
    const m = mockFetch(200, { session: "wss_1", expires_in: 60, widget_url: "https://binodex.app/embed/pay?mode=deposit" });
    const s = await brokerFetch<{ session: string }>("/broker/widget-sessions", {
      method: "POST",
      token: "USER",
      fetchImpl: m.fetch,
      body: { origin: "https://app.test", mode: "deposit", user_ip: "203.0.113.7" },
    });
    expect(s.session).toBe("wss_1");
    expect(JSON.parse(String(m.calls[0].init.body))).toEqual({ origin: "https://app.test", mode: "deposit", user_ip: "203.0.113.7" });
  });
});

describe("7. Completed deposit verification", () => {
  const rates = { tokensPerUsd: 10, minDepositUsd: 5 };
  it("credits only completed deposits", () => {
    expect(evaluateDeposit({ type: "deposit", status: "completed", sum: 20 }, rates)).toEqual({ ok: true, amountUsd: 20, tokens: 200 });
    expect(evaluateDeposit({ type: "deposit", status: "pending", sum: 20 }, rates)).toMatchObject({ ok: false, reason: "NOT_COMPLETED" });
    expect(evaluateDeposit({ type: "withdrawal", status: "completed", sum: 20 }, rates)).toMatchObject({ ok: false, reason: "NOT_DEPOSIT" });
  });
  it("never credits an arbitrary amount when the rate is not set", () => {
    expect(evaluateDeposit({ type: "deposit", status: "completed", sum: 20 }, { tokensPerUsd: null, minDepositUsd: null })).toMatchObject({ ok: false, reason: "RATE_NOT_SET" });
    expect(tokensForUsd(20, null)).toBeNull();
  });
  it("respects the minimum deposit and rounds down", () => {
    expect(evaluateDeposit({ type: "deposit", status: "completed", sum: 4.99 }, rates)).toMatchObject({ ok: false, reason: "BELOW_MINIMUM" });
    expect(tokensForUsd(10.19, 3)).toBe(30);
  });
});

describe("8. Double-credit protection", () => {
  it("the same payment reference is applied only once", async () => {
    const { tx, balances } = fakeTokenTx({ u1: 0 });
    const change = { userId: "u1", delta: 200, type: "DEPOSIT_CREDIT" as const, description: "dep", referenceId: "payment:84021" };
    const first = await applyTokenChangeTx(tx as unknown as Tx, change);
    const second = await applyTokenChangeTx(tx as unknown as Tx, change);
    expect(first.applied).toBe(true);
    expect(second).toMatchObject({ applied: false, duplicate: true });
    expect(balances.get("u1")).toBe(200);
  });
});

describe("9. Developer adds tokens", () => {
  it("creates a transaction with before/after balances", async () => {
    const { tx, txs } = fakeTokenTx({ u1: 5 });
    const r = await applyTokenChangeTx(tx as unknown as Tx, { userId: "u1", delta: 50, type: "ADMIN_ADD", description: "bonus", referenceId: "admin:1", createdBy: "dev" });
    expect(r).toMatchObject({ applied: true, balanceBefore: 5, balanceAfter: 55 });
    expect(txs.get("admin:1")?.type).toBe("ADMIN_ADD");
  });
});

describe("10. Token debit", () => {
  it("debits atomically and never goes negative", async () => {
    const { tx, balances } = fakeTokenTx({ u1: 3 });
    await applyTokenChangeTx(tx as unknown as Tx, { userId: "u1", delta: -2, type: "TRADE_USAGE", description: "t", referenceId: "trade:a" });
    expect(balances.get("u1")).toBe(1);
    await expect(
      applyTokenChangeTx(tx as unknown as Tx, { userId: "u1", delta: -2, type: "TRADE_USAGE", description: "t", referenceId: "trade:b" }),
    ).rejects.toBeInstanceOf(InsufficientTokensError);
    expect(balances.get("u1")).toBe(1);
  });
  it("rejects non-integer or zero deltas", async () => {
    const { tx } = fakeTokenTx({ u1: 3 });
    await expect(applyTokenChangeTx(tx as unknown as Tx, { userId: "u1", delta: 0, type: "ADJUSTMENT", description: "", referenceId: "x" })).rejects.toThrow();
    await expect(applyTokenChangeTx(tx as unknown as Tx, { userId: "u1", delta: 1.5, type: "ADJUSTMENT", description: "", referenceId: "y" })).rejects.toThrow();
  });
});
