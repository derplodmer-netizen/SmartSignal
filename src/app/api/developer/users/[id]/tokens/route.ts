import { headers } from "next/headers";
import { ApiError, json, param, readJson, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { tokenAdjustSchema } from "@/lib/validation";
import { applyTokenChange, InsufficientTokensError } from "@/lib/services/tokens";
import { audit } from "@/lib/services/journal";

/**
 * Manual token add/remove. Always a transaction (never a raw balance edit).
 * operationId (UUID generated when the modal opens) makes double-submits harmless.
 */
export const POST = route(async (req, ctx) => {
  const dev = await requireDeveloper();
  const userId = await param(ctx, "id");
  const body = tokenAdjustSchema.parse(await readJson(req));
  const exists = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!exists) throw new ApiError(404, "NOT_FOUND", "User not found");
  const delta = body.operation === "ADMIN_ADD" ? body.amount : -body.amount;
  try {
    const result = await applyTokenChange({
      userId,
      delta,
      type: body.operation,
      description: body.reason,
      referenceId: `admin:${body.operationId}`,
      createdBy: dev.id,
    });
    if (result.applied) {
      await audit({
        action: body.operation,
        developerId: dev.id,
        targetUserId: userId,
        description: `${delta > 0 ? "+" : ""}${delta} tokens: ${body.reason}`,
        metadata: { balanceBefore: result.balanceBefore, balanceAfter: result.balanceAfter, operationId: body.operationId },
        ip: clientIp(await headers()),
      });
    }
    return json(result);
  } catch (error) {
    if (error instanceof InsufficientTokensError) {
      throw new ApiError(409, "INSUFFICIENT_TOKENS", `User has only ${error.balance} tokens`);
    }
    throw error;
  }
});
