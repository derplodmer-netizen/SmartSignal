import { headers } from "next/headers";
import { ZodError } from "zod";
import { ConfigError, env } from "@/lib/env";
import { getAdminActor, getCurrentUser, type CurrentUser } from "@/lib/session";
import { ReauthRequiredError } from "@/lib/binodex/tokens";
import { BrokerApiError } from "@/lib/binodex/http";
import { memoryRateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? code);
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export type RouteCtx = { params: Promise<Record<string, string | string[]>> };
type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

export async function param(ctx: RouteCtx, name: string): Promise<string> {
  const value = (await ctx.params)[name];
  if (typeof value !== "string" || !value || value.length > 64) throw new ApiError(400, "BAD_PARAM", `Invalid ${name}`);
  return value;
}

/** Wraps a route handler: CSRF origin check for mutations, rate limit, unified error responses. */
export function route<C = RouteCtx>(handler: Handler<C>, opts: { rateLimit?: [number, number] } = {}): Handler<C> {
  return async (req, ctx) => {
    try {
      const h = await headers();
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(h);
      const [max, windowMs] = opts.rateLimit ?? [120, 60_000];
      const key = `${new URL(req.url).pathname}:${clientIp(h) ?? "unknown"}`;
      if (!memoryRateLimit(key, max, windowMs)) throw new ApiError(429, "RATE_LIMITED", "Too many requests");
      return await handler(req, ctx);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

function assertSameOrigin(h: Headers) {
  const origin = h.get("origin");
  if (!origin) return; // non-browser clients; cookies are SameSite anyway
  const allowed = new Set([new URL(env.appUrl).origin]);
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    allowed.add(`https://${host}`);
    if (!env.isProd) allowed.add(`http://${host}`);
  }
  if (!allowed.has(origin)) throw new ApiError(403, "BAD_ORIGIN", "Cross-origin request rejected");
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return json({ error: { code: error.code, message: error.message, details: error.details } }, error.status);
  }
  if (error instanceof ZodError) {
    return json({ error: { code: "VALIDATION", message: "Invalid request", details: error.flatten() } }, 400);
  }
  if (error instanceof ReauthRequiredError) {
    return json({ error: { code: "REAUTH_REQUIRED", message: error.message } }, 401);
  }
  if (error instanceof BrokerApiError) {
    return json(
      { error: { code: error.code ?? "BINODEX_ERROR", message: error.message } },
      error.status >= 400 && error.status < 600 ? error.status : 502,
    );
  }
  if (error instanceof ConfigError) {
    console.error("[config]", error.message);
    return json({ error: { code: "NOT_CONFIGURED", message: "Service is not configured yet" } }, 503);
  }
  console.error("[api]", error);
  return json({ error: { code: "INTERNAL", message: "Internal error" } }, 500);
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  return user;
}

/** User with granted platform access (not blocked / suspended / unverified). */
export async function requireActiveUser(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.accessStatus !== "ACTIVE") throw new ApiError(403, "ACCESS_" + user.accessStatus, "Platform access is not active");
  return user;
}

/**
 * Admin Panel access: developer password session or a signed-in trader-blogger.
 * passwordOnly — actions reserved for the developer password session (role management).
 */
export async function requireDeveloper(opts: { passwordOnly?: boolean } = {}) {
  const actor = await getAdminActor();
  if (!actor) throw new ApiError(401, "DEVELOPER_ONLY", "Admin access required");
  if (opts.passwordOnly && actor.role !== "DEVELOPER") throw new ApiError(403, "DEVELOPER_ONLY", "Only the developer password session can do this");
  return actor;
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "BAD_JSON", "Body must be JSON");
  }
}
