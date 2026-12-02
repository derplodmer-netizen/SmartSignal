import { describe, expect, it } from "vitest";
import { buildAuthorizeUrl, exchangeCode, refreshTokenPair } from "@/lib/binodex/oauth";
import { BrokerApiError } from "@/lib/binodex/http";
import { tokenExpiry } from "@/lib/binodex/tokens";
import { checkTraderAttribution } from "@/lib/binodex/partner";
import { decideAccess } from "@/lib/services/access";
import { decryptSecret, encryptSecret, safeEqual, hashToken } from "@/lib/crypto";
import { mockFetch } from "./helpers";

describe("1. Binodex registration (authorize URL)", () => {
  it("contains client_id, redirect_uri, state, ref and response_mode", () => {
    const url = new URL(
      buildAuthorizeUrl({ platformUrl: "https://binodex.app", clientId: "cid", redirectUri: "https://app.test/auth/callback", state: "st", ref: "REF123" }),
    );
    expect(url.origin + url.pathname).toBe("https://binodex.app/oauth/authorize");
    expect(url.searchParams.get("client_id")).toBe("cid");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app.test/auth/callback");
    expect(url.searchParams.get("state")).toBe("st");
    expect(url.searchParams.get("ref")).toBe("REF123");
    expect(url.searchParams.get("response_mode")).toBe("query");
  });
  it("omits ref when not configured", () => {
    const url = new URL(buildAuthorizeUrl({ platformUrl: "https://binodex.app", clientId: "c", redirectUri: "r", state: "s" }));
    expect(url.searchParams.has("ref")).toBe(false);
  });
});

describe("2. OAuth callback (code exchange)", () => {
  it("POSTs grant_type=authorization_code with the server-side secret", async () => {
    const m = mockFetch(200, { access_token: "a", refresh_token: "r", token_type: "Bearer", expires_in: 604800, user: { id: 1, email: "u@x", is_partner_client: true } });
    const data = await exchangeCode("CODE", m.fetch);
    expect(data.user.id).toBe(1);
    expect(m.calls[0].url).toBe("https://broker.test/v1/broker/oauth/token");
    const body = JSON.parse(String(m.calls[0].init.body));
    expect(body).toMatchObject({ grant_type: "authorization_code", code: "CODE", client_id: "test-client", client_secret: "test-secret", redirect_uri: "https://app.test/auth/callback" });
  });
  it("surfaces 400 (expired / reused code) as BrokerApiError", async () => {
    const m = mockFetch(400, { error: { message: "invalid_grant" } });
    await expect(exchangeCode("OLD", m.fetch)).rejects.toBeInstanceOf(BrokerApiError);
  });
  it("state comparison is constant-time and exact", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("3. Referral status (Partner API)", () => {
  it("VERIFIED when Partner API returns the trader", async () => {
    const m = mockFetch(200, { code: 200, message: "ok", data: { uid: 53192, deals: 3 } });
    const r = await checkTraderAttribution("53192", { fetchImpl: m.fetch, apiKey: "k", apiUrl: "https://partner.test/v1" });
    expect(r.status).toBe("VERIFIED");
    expect(m.calls[0].url).toBe("https://partner.test/v1/partner-api/stats/trader/53192");
    expect((m.calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer k");
  });
  it("NOT_ATTRIBUTED on 404 USER_NOT_FOUND", async () => {
    const m = mockFetch(404, { code: 404, reason: "USER_NOT_FOUND" });
    expect((await checkTraderAttribution("1", { fetchImpl: m.fetch, apiKey: "k" })).status).toBe("NOT_ATTRIBUTED");
  });
  it("UNAVAILABLE without key or on errors — never grants access automatically", async () => {
    expect((await checkTraderAttribution("1", { apiKey: "" })).status).toBe("UNAVAILABLE");
    const m = mockFetch(500, {});
    expect((await checkTraderAttribution("1", { fetchImpl: m.fetch, apiKey: "k" })).status).toBe("UNAVAILABLE");
    expect(decideAccess("PENDING_VERIFICATION", "UNAVAILABLE")).toBe("PENDING_VERIFICATION");
  });
  it("uid mismatch is not accepted", async () => {
    const m = mockFetch(200, { data: { uid: 999 } });
    expect((await checkTraderAttribution("1", { fetchImpl: m.fetch, apiKey: "k" })).status).toBe("UNAVAILABLE");
  });
  it("trader-blogger skips the referral condition but stays subject to admin blocks", () => {
    expect(decideAccess("PENDING_VERIFICATION", "NOT_ATTRIBUTED", "BLOGGER")).toBe("ACTIVE");
    expect(decideAccess("NOT_REFERRAL", "SKIPPED", "BLOGGER")).toBe("ACTIVE");
    expect(decideAccess("BLOCKED", "SKIPPED", "BLOGGER")).toBe("BLOCKED");
    expect(decideAccess("SUSPENDED", "VERIFIED", "BLOGGER")).toBe("SUSPENDED");
    expect(decideAccess("PENDING_VERIFICATION", "NOT_ATTRIBUTED", "USER")).toBe("NOT_REFERRAL");
  });
  it("decideAccess mapping", () => {
    expect(decideAccess("PENDING_VERIFICATION", "VERIFIED")).toBe("ACTIVE");
    expect(decideAccess("PENDING_VERIFICATION", "NOT_ATTRIBUTED")).toBe("NOT_REFERRAL");
    expect(decideAccess("NOT_REFERRAL", "VERIFIED")).toBe("ACTIVE");
  });
});

describe("4. Token refresh", () => {
  it("calls /broker/user-auth/refresh with the refresh token and returns a new pair", async () => {
    const m = mockFetch(200, { access_token: "a2", refresh_token: "r2", token_type: "Bearer", expires_in: 604800 });
    const pair = await refreshTokenPair("r1", m.fetch);
    expect(pair.refresh_token).toBe("r2");
    expect(m.calls[0].url).toBe("https://broker.test/v1/broker/user-auth/refresh");
    expect(JSON.parse(String(m.calls[0].init.body))).toEqual({ refresh_token: "r1" });
  });
  it("computes access (7 d) and refresh (90 d) expiry", () => {
    const now = 1_700_000_000_000;
    const e = tokenExpiry({ expires_in: 604800 }, now);
    expect(e.tokenExpiresAt.getTime() - now).toBe(604800 * 1000);
    expect(e.refreshExpiresAt.getTime() - now).toBe(90 * 86400 * 1000);
  });
  it("tokens are encrypted at rest (AES-256-GCM) and tamper-evident", () => {
    const key = process.env.TOKEN_ENCRYPTION_KEY!;
    const enc = encryptSecret("secret-token", key);
    expect(enc).not.toContain("secret-token");
    expect(decryptSecret(enc, key)).toBe("secret-token");
    const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "B" : "A");
    expect(() => decryptSecret(tampered, key)).toThrow();
  });
  it("session tokens are stored only as HMAC hashes", () => {
    expect(hashToken("t", "s")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken("t", "s")).not.toBe(hashToken("t", "s2"));
  });
});
