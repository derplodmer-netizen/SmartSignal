import { cookies, headers } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { hashToken, randomToken } from "@/lib/crypto";
import { clientIp } from "@/lib/request";

export const USER_COOKIE = "ss_session";
export const DEV_COOKIE = "ss_dev";
export const OAUTH_STATE_COOKIE = "ss_oauth_state";
export const LANG_COOKIE = "ss_lang";

const USER_SESSION_DAYS = 30;
const DEV_SESSION_HOURS = 8;

function baseCookie(maxAge: number, sameSite: "lax" | "strict" = "lax") {
  return { httpOnly: true, secure: env.isProd, sameSite, path: "/", maxAge };
}

// ── User sessions (stored in PostgreSQL → survive restarts and scale across instances) ──

export async function createUserSession(userId: string) {
  const token = randomToken();
  const h = await headers();
  await prisma.session.create({
    data: {
      tokenHash: hashToken(token, env.sessionSecret),
      userId,
      expiresAt: new Date(Date.now() + USER_SESSION_DAYS * 86_400_000),
      ip: clientIp(h),
      userAgent: (h.get("user-agent") ?? "").slice(0, 300),
    },
  });
  (await cookies()).set(USER_COOKIE, token, baseCookie(USER_SESSION_DAYS * 86_400));
}

export async function destroyUserSession() {
  const jar = await cookies();
  const token = jar.get(USER_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token, env.sessionSecret) } });
  jar.delete(USER_COOKIE);
}

/** Current user (cached per request). Returns null when not signed in. */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(USER_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token, env.sessionSecret) },
    include: { user: { include: { settings: true, tokenBalance: true, binodexAccount: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const user = session.user;
  if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > 5 * 60_000) {
    await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } }).catch(() => undefined);
  }
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

// ── OAuth state (CSRF) ──

export async function setOAuthState(state: string) {
  (await cookies()).set(OAUTH_STATE_COOKIE, state, baseCookie(600));
}

const OAUTH_NEXT_COOKIE = "ss_oauth_next";

/** Where to land after sign-in. Only fixed internal paths are accepted (no open redirect). */
export async function setOAuthNext(next: string | null) {
  const jar = await cookies();
  if (next === "/developer" || next === "/dashboard") jar.set(OAUTH_NEXT_COOKIE, next, baseCookie(600));
  else jar.delete(OAUTH_NEXT_COOKIE);
}

export async function takeOAuthNext(): Promise<string | null> {
  const jar = await cookies();
  const v = jar.get(OAUTH_NEXT_COOKIE)?.value ?? null;
  jar.delete(OAUTH_NEXT_COOKIE);
  return v === "/developer" || v === "/dashboard" ? v : null;
}

export async function takeOAuthState(): Promise<string | null> {
  const jar = await cookies();
  const value = jar.get(OAUTH_STATE_COOKIE)?.value ?? null;
  jar.delete(OAUTH_STATE_COOKIE);
  return value;
}

// ── Developer sessions (role DEVELOPER) ──

export async function createDeveloperSession(ip: string | null) {
  const token = randomToken();
  const session = await prisma.developerSession.create({
    data: {
      tokenHash: hashToken(token, env.sessionSecret),
      expiresAt: new Date(Date.now() + DEV_SESSION_HOURS * 3_600_000),
      ip,
    },
  });
  (await cookies()).set(DEV_COOKIE, token, baseCookie(DEV_SESSION_HOURS * 3600, "strict"));
  return session;
}

export const getDeveloperSession = cache(async () => {
  const token = (await cookies()).get(DEV_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.developerSession.findUnique({ where: { tokenHash: hashToken(token, env.sessionSecret) } });
  if (!session || session.expiresAt < new Date()) return null;
  return { id: session.id, role: "DEVELOPER" as const };
});

export type AdminActor =
  | { id: string; role: "DEVELOPER" }
  | { id: string; role: "BLOGGER"; userId: string; username: string };

/** Who may use the Admin (Developer) Panel: password session, or a signed-in trader-blogger. */
export const getAdminActor = cache(async (): Promise<AdminActor | null> => {
  const dev = await getDeveloperSession();
  if (dev) return { id: dev.id, role: "DEVELOPER" };
  const user = await getCurrentUser();
  if (user && user.role === "BLOGGER" && user.accessStatus !== "BLOCKED" && user.accessStatus !== "SUSPENDED") {
    return { id: `blogger:${user.id}`, role: "BLOGGER", userId: user.id, username: user.username };
  }
  return null;
});

export async function destroyDeveloperSession() {
  const jar = await cookies();
  const token = jar.get(DEV_COOKIE)?.value;
  if (token) await prisma.developerSession.deleteMany({ where: { tokenHash: hashToken(token, env.sessionSecret) } });
  jar.delete(DEV_COOKIE);
}
