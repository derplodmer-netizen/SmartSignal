import { env } from "@/lib/env";
import { json, readJson, requireUser, route } from "@/lib/api";
import { brokerFetch } from "@/lib/binodex/http";
import { withUserToken } from "@/lib/binodex/tokens";
import type { WidgetSession } from "@/lib/binodex/types";
import { clientIp } from "@/lib/request";

export const dynamic = "force-dynamic";

/**
 * sessionEndpoint for <Pay.Root>: creates a one-time widget session (POST /v1/broker/widget-sessions)
 * with the user's token on the server and relays the Binodex response UNCHANGED (the SDK reads extra fields).
 * Only "deposit" mode is offered by Smart Signal.
 */
export const POST = route(
  async (req) => {
    const user = await requireUser();
    await readJson(req).catch(() => ({})); // SDK sends { mode }; we always use deposit
    const ip = clientIp(req.headers);
    const session = await withUserToken(user.id, (token) =>
      brokerFetch<WidgetSession>("/broker/widget-sessions", {
        method: "POST",
        token,
        body: { origin: new URL(env.appUrl).origin, mode: "deposit", ...(ip ? { user_ip: ip } : {}) },
      }),
    );
    return json(session);
  },
  { rateLimit: [20, 60_000] },
);
