import { headers } from "next/headers";
import { z } from "zod";
import { ApiError, json, param, readJson, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { signalSchema } from "@/lib/validation";
import { cancelSignal, publishSignal } from "@/lib/services/signals";
import { audit } from "@/lib/services/journal";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("update"), data: signalSchema }),
  z.object({ action: z.literal("publish") }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("result"), result: z.enum(["WIN", "LOSS", "DRAW"]) }),
]);

/** Edit (drafts only), publish, cancel, or record the result of a completed signal. */
export const POST = route(async (req, ctx) => {
  const dev = await requireDeveloper();
  const id = await param(ctx, "id");
  const body = actionSchema.parse(await readJson(req));
  const signal = await prisma.signal.findUnique({ where: { id } });
  if (!signal) throw new ApiError(404, "NOT_FOUND", "Signal not found");

  let updated;
  try {
    switch (body.action) {
      case "update":
        if (signal.status !== "DRAFT") throw new ApiError(409, "NOT_DRAFT", "Only drafts can be edited");
        updated = await prisma.signal.update({
          where: { id },
          data: {
            assetId: body.data.assetId ?? null,
            pair: body.data.pair,
            direction: body.data.direction,
            expiry: body.data.expiry,
            comment: body.data.comment || null,
            startAt: body.data.startAt ? new Date(body.data.startAt) : null,
            audience: body.data.audience,
            groupId: body.data.audience === "GROUP" ? body.data.groupId ?? null : null,
          },
        });
        break;
      case "publish":
        updated = await publishSignal(id);
        break;
      case "cancel":
        await cancelSignal(id);
        updated = await prisma.signal.findUnique({ where: { id } });
        break;
      case "result":
        if (signal.status !== "COMPLETED") throw new ApiError(409, "NOT_COMPLETED", "Result can be set after completion");
        updated = await prisma.signal.update({ where: { id }, data: { result: body.result } });
        break;
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(409, "SIGNAL_STATE", error instanceof Error ? error.message : "Invalid state");
  }
  await audit({
    action: `SIGNAL_${body.action.toUpperCase()}`,
    developerId: dev.id,
    description: `${signal.pair} ${signal.direction} → ${updated?.status ?? ""}`,
    metadata: { signalId: id },
    ip: clientIp(await headers()),
  });
  return json({ signal: updated });
});
