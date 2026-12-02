import type { AccessStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { checkTraderAttribution, type AttributionResult } from "@/lib/binodex/partner";

/**
 * Referral access: only users attributed to OUR partner account get access.
 * The OAuth `ref` parameter attributes NEW registrations; existing users are verified via Partner API.
 * Admin decisions (BLOCKED / SUSPENDED) are never overridden by an automatic check.
 */

export function decideAccess(current: AccessStatus, check: AttributionResult["status"] | "SKIPPED", role: UserRole = "USER"): AccessStatus {
  if (current === "BLOCKED" || current === "SUSPENDED") return current;
  // Trader-blogger: no referral condition.
  if (role === "BLOGGER") return "ACTIVE";
  if (check === "VERIFIED") return "ACTIVE";
  if (check === "NOT_ATTRIBUTED") return current === "ACTIVE" ? "ACTIVE" : "NOT_REFERRAL";
  return current === "ACTIVE" ? "ACTIVE" : "PENDING_VERIFICATION";
}

export async function verifyReferral(
  userId: string,
): Promise<{ status: AccessStatus; check: AttributionResult | { status: "SKIPPED" } }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.role === "BLOGGER") {
    const status = decideAccess(user.accessStatus, "SKIPPED", "BLOGGER");
    if (status !== user.accessStatus) {
      await prisma.user.update({ where: { id: userId }, data: { accessStatus: status, accessReason: "blogger: referral not required" } });
    }
    return { status, check: { status: "SKIPPED" } };
  }
  const check = await checkTraderAttribution(user.binodexUserId);
  const status = decideAccess(user.accessStatus, check.status);
  await prisma.user.update({
    where: { id: userId },
    data: {
      accessStatus: status,
      referralCheckedAt: new Date(),
      ...(check.status === "VERIFIED" && !user.referralVerifiedAt ? { referralVerifiedAt: new Date() } : {}),
      ...(status !== user.accessStatus ? { accessReason: `auto: partner check ${check.status}` } : {}),
    },
  });
  return { status, check };
}

/** Grant / remove the trader-blogger role. Granting also opens access (unless blocked/suspended). */
export async function setBloggerRole(userId: string, isBlogger: boolean, reason: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  await prisma.user.update({
    where: { id: userId },
    data: {
      role: isBlogger ? "BLOGGER" : "USER",
      ...(isBlogger && user.accessStatus !== "BLOCKED" && user.accessStatus !== "SUSPENDED"
        ? { accessStatus: "ACTIVE", accessReason: `blogger: ${reason}` }
        : {}),
    },
  });
  // Removing the role puts the user back under the normal referral rule.
  if (!isBlogger) await verifyReferral(userId);
}

/** Admin access change. Blocking/suspending immediately stops auto trading. */
export async function setAccess(userId: string, status: AccessStatus, reason: string) {
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { accessStatus: status, accessReason: reason } });
    if (status === "BLOCKED" || status === "SUSPENDED") {
      await tx.userSettings.updateMany({ where: { userId }, data: { autoTradingEnabled: false } });
      await tx.tradingCommand.updateMany({
        where: { userId, status: "PENDING" },
        data: { status: "SKIPPED", error: `access ${status}` },
      });
    }
  });
}
