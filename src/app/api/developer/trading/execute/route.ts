import { headers } from "next/headers";
import { ApiError, json, readJson, requireDeveloper, route } from "@/lib/api";
import { findPair } from "@/lib/binodex/market";
import { clientIp } from "@/lib/request";
import { managedExecuteSchema } from "@/lib/validation";
import { executeTrade } from "@/lib/services/trading";
import { audit } from "@/lib/services/journal";

/**
 * Step 2: execute the confirmed batch. commandId = managed:<batchId>:<userId> → re-submitting the same batch
 * never opens a second trade. Each user's own tokens pay for that user's trade only.
 */
export const POST = route(
  async (req) => {
    const dev = await requireDeveloper();
    const body = managedExecuteSchema.parse(await readJson(req));
    const pair = await findPair(body.assetId);
    if (!pair) throw new ApiError(400, "UNKNOWN_PAIR", "Pair is not available");
    const ip = clientIp(await headers());
    await audit({
      action: "MANAGED_BATCH",
      developerId: dev.id,
      description: `Managed ${pair.symbol} ${body.direction} ${body.expiry}s $${body.amount} for ${body.userIds.length} users`,
      metadata: { batchId: body.batchId, userIds: body.userIds },
      ip,
    });
    const results = [];
    for (const userId of Array.from(new Set<string>(body.userIds))) {
      const outcome = await executeTrade({
        commandId: `managed:${body.batchId}:${userId}`,
        batchId: body.batchId,
        userId,
        source: "MANAGED",
        assetId: pair.id,
        pair: pair.symbol,
        direction: body.direction,
        expiry: body.expiry,
        amount: body.amount,
      });
      results.push({ userId, ...outcome });
      await audit({
        action: "MANAGED_TRADE",
        developerId: dev.id,
        targetUserId: userId,
        description: `${pair.symbol} ${body.direction}: ${outcome.status}${"code" in outcome ? ` (${outcome.code})` : ""}`,
        metadata: { batchId: body.batchId },
        ip,
      });
    }
    return json({ batchId: body.batchId, results });
  },
  { rateLimit: [10, 60_000] },
);
