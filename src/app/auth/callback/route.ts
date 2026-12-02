import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { exchangeCode } from "@/lib/binodex/oauth";
import { BrokerApiError } from "@/lib/binodex/http";
import { createUserSession, LANG_COOKIE, takeOAuthNext, takeOAuthState } from "@/lib/session";
import { upsertUserFromOAuth } from "@/lib/services/users";
import { isLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

/** OAuth callback: verify state → exchange one-time code (120 s) → store encrypted tokens → session cookie. */
export async function GET(req: Request) {
  const appUrl = env.appUrl;
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expected = await takeOAuthState();

  if (!code || !state || !expected || !safeEqual(state, expected)) {
    return NextResponse.redirect(new URL("/login?error=state", appUrl));
  }
  try {
    const data = await exchangeCode(code);
    const langCookie = (await cookies()).get(LANG_COOKIE)?.value;
    const language = isLocale(langCookie) ? langCookie : env.defaultLanguage;
    const user = await upsertUserFromOAuth(data, language);
    await createUserSession(user.id);
    const next = await takeOAuthNext();
    const target =
      next === "/developer" && user.role === "BLOGGER"
        ? "/developer"
        : user.accessStatus === "ACTIVE"
          ? "/dashboard"
          : "/dashboard?access=check";
    return NextResponse.redirect(new URL(target, appUrl));
  } catch (error) {
    const reason = error instanceof BrokerApiError ? `oauth_${error.status}` : "oauth";
    console.error("[oauth callback]", error instanceof Error ? error.message : error);
    return NextResponse.redirect(new URL(`/login?error=${reason}`, appUrl));
  }
}
