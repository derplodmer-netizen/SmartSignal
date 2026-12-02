import { json, requireUser, route } from "@/lib/api";
import { topupDemo } from "@/lib/binodex/market";
import { BrokerApiError } from "@/lib/binodex/http";
import { withUserToken } from "@/lib/binodex/tokens";

/** Refill the Binodex DEMO account (only allowed by Binodex when demo total ≤ 10 USD, once per 10 min). */
export const POST = route(
  async () => {
    const user = await requireUser();
    try {
      const data = await withUserToken(user.id, (token) => topupDemo(token));
      return json({ ok: true, credited: data.credited, demo: data.demo });
    } catch (error) {
      if (error instanceof BrokerApiError && error.code) {
        const retry = (error.details as { retry_after?: number } | undefined)?.retry_after;
        return json({ ok: false, code: error.code, retryAfter: retry ?? null }, 200);
      }
      throw error;
    }
  },
  { rateLimit: [5, 60_000] },
);
