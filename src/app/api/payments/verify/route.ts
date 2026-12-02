import { json, readJson, requireUser, route } from "@/lib/api";
import { verifyPaymentSchema } from "@/lib/validation";
import { verifyAndCreditDeposit } from "@/lib/services/payments";

/**
 * Called after the SDK reports `deposit.credited`. The event is NOT trusted:
 * the server reads the payment from Binodex and credits tokens at most once (unique payment id + transaction).
 */
export const POST = route(
  async (req) => {
    const user = await requireUser();
    const { paymentId } = verifyPaymentSchema.parse(await readJson(req));
    const result = await verifyAndCreditDeposit(user.id, paymentId);
    return json(result);
  },
  { rateLimit: [20, 60_000] },
);
