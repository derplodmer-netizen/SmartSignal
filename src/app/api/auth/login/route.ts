import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { randomToken } from "@/lib/crypto";
import { buildAuthorizeUrl } from "@/lib/binodex/oauth";
import { setOAuthNext, setOAuthState } from "@/lib/session";
import { memoryRateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

export const dynamic = "force-dynamic";

/** «Войти через Binodex»: creates a random state (CSRF) and redirects to https://binodex.app/oauth/authorize */
export async function GET(req: Request) {
  const appUrl = env.appUrl;
  if (!memoryRateLimit(`login:${clientIp(req.headers) ?? "?"}`, 20, 60_000)) {
    return NextResponse.redirect(new URL("/login?error=rate_limited", appUrl));
  }
  if (!env.broker.configured) return NextResponse.redirect(new URL("/login?error=not_configured", appUrl));
  const state = randomToken(24);
  await setOAuthState(state);
  await setOAuthNext(new URL(req.url).searchParams.get("next"));
  const url = buildAuthorizeUrl({
    platformUrl: env.broker.platformUrl,
    clientId: env.broker.clientId,
    redirectUri: env.broker.redirectUri,
    state,
    ref: env.broker.refCode || undefined,
    responseMode: "query",
  });
  return NextResponse.redirect(url);
}
