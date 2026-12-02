import { env } from "@/lib/env";
import { brokerFetch, type FetchImpl } from "./http";
import type { OAuthTokenResponse, TokenPair } from "./types";

/**
 * Binodex OAuth 2.0 (authorization code, no consent screen).
 * Docs: binodex-broker-api-ru.md → "Вход через Binodex (OAuth)".
 */

export interface AuthorizeParams {
  platformUrl: string;
  clientId: string;
  redirectUri: string;
  state: string;
  ref?: string;
  responseMode?: "query" | "web_message";
}

export function buildAuthorizeUrl(p: AuthorizeParams): string {
  const url = new URL("/oauth/authorize", p.platformUrl);
  url.searchParams.set("client_id", p.clientId);
  url.searchParams.set("redirect_uri", p.redirectUri);
  url.searchParams.set("state", p.state);
  if (p.ref) url.searchParams.set("ref", p.ref);
  url.searchParams.set("response_mode", p.responseMode ?? "query");
  return url.toString();
}

/** POST /v1/broker/oauth/token — server-to-server only (uses client_secret). Code lives 120 s, single use. */
export async function exchangeCode(code: string, fetchImpl?: FetchImpl): Promise<OAuthTokenResponse> {
  return brokerFetch<OAuthTokenResponse>("/broker/oauth/token", {
    method: "POST",
    fetchImpl,
    body: {
      grant_type: "authorization_code",
      code,
      client_id: env.broker.clientId,
      client_secret: env.broker.clientSecret,
      redirect_uri: env.broker.redirectUri,
    },
  });
}

/**
 * Refresh: POST /v1/broker/user-auth/refresh { refresh_token } → new token pair.
 * Route taken from the official reference terminal (github.com/binodex/broker-web, src/app/api/auth/refresh/route.ts).
 * Refresh tokens are single-use: reusing an old one revokes the whole session chain.
 */
export async function refreshTokenPair(refreshToken: string, fetchImpl?: FetchImpl): Promise<TokenPair> {
  return brokerFetch<TokenPair>("/broker/user-auth/refresh", {
    method: "POST",
    fetchImpl,
    body: { refresh_token: refreshToken },
  });
}

export const ACCESS_TOKEN_TTL_FALLBACK_S = 7 * 24 * 3600;
export const REFRESH_TOKEN_TTL_S = 90 * 24 * 3600;
