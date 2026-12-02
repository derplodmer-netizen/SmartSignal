import { headers } from "next/headers";
import { ApiError, json, readJson, route } from "@/lib/api";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { dbAttemptAllowed, recordAttempt } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { createDeveloperSession } from "@/lib/session";
import { developerLoginSchema } from "@/lib/validation";
import { audit } from "@/lib/services/journal";

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;

/** Developer Panel login: password from ENV only, constant-time compare, 5 failures / 15 min per IP, audit log. */
export const POST = route(
  async (req) => {
    const ip = clientIp(await headers());
    const key = `dev-login:${ip ?? "unknown"}`;
    if (!env.developerPassword || env.developerPassword.length < 12) {
      throw new ApiError(503, "DEV_DISABLED", "Developer panel is disabled (DEVELOPER_ACCESS_PASSWORD not set or too short)");
    }
    if (!(await dbAttemptAllowed(key, MAX_FAILURES, WINDOW_MS))) {
      await audit({ action: "DEV_LOGIN_LOCKED", description: "Too many failed attempts", ip });
      throw new ApiError(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again later.");
    }
    const { password } = developerLoginSchema.parse(await readJson(req));
    const ok = safeEqual(password, env.developerPassword);
    await recordAttempt(key, ok);
    if (!ok) {
      await audit({ action: "DEV_LOGIN_FAILED", description: "Wrong developer password", ip });
      await new Promise((r) => setTimeout(r, 400));
      throw new ApiError(401, "WRONG_PASSWORD", "Wrong password");
    }
    const session = await createDeveloperSession(ip);
    await audit({ action: "DEV_LOGIN", developerId: session.id, description: "Developer signed in", ip });
    return json({ ok: true });
  },
  { rateLimit: [10, 60_000] },
);
