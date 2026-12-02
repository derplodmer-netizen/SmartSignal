import { randomUUID } from "node:crypto";
import { ApiError, json, readJson, requireDeveloper, route } from "@/lib/api";
import { findPair, allowedDurations } from "@/lib/binodex/market";
import { managedTradeSchema } from "@/lib/validation";
import { prepareManaged } from "@/lib/services/managed";

/** Step 1 of managed trading: checks access, tokens, connection, permission, consent for each selected user. */
export const POST = route(async (req) => {
  await requireDeveloper();
  const body = managedTradeSchema.parse(await readJson(req));
  const pair = await findPair(body.assetId);
  if (!pair) throw new ApiError(400, "UNKNOWN_PAIR", "Pair is not available");
  if (!allowedDurations(pair).includes(body.expiry)) throw new ApiError(400, "BAD_EXPIRY", "Expiry not allowed for this pair");
  const rows = await prepareManaged(body.userIds);
  return json({
    batchId: randomUUID(),
    pair: pair.symbol,
    rows,
    eligibleCount: rows.filter((r) => r.eligible).length,
    skippedCount: rows.filter((r) => !r.eligible).length,
  });
});
