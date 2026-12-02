import { json, requireUser, route } from "@/lib/api";
import { verifyReferral } from "@/lib/services/access";

/** User-triggered re-check of the referral attribution via Partner API. */
export const POST = route(
  async () => {
    const user = await requireUser();
    const { status, check } = await verifyReferral(user.id);
    return json({ accessStatus: status, check: check.status });
  },
  { rateLimit: [5, 60_000] },
);
