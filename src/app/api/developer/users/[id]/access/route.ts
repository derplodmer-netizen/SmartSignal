import { headers } from "next/headers";
import { ApiError, json, param, readJson, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { accessChangeSchema } from "@/lib/validation";
import { setAccess, setBloggerRole, verifyReferral } from "@/lib/services/access";
import { audit } from "@/lib/services/journal";

/** Grant / block / restore / suspend access, block auto trading, allow/deny signals. Reason required, audited. */
export const POST = route(async (req, ctx) => {
  const userId = await param(ctx, "id");
  const body = accessChangeSchema.parse(await readJson(req));
  // Granting/removing the blogger role is reserved for the developer password session.
  const roleAction = body.action === "MAKE_BLOGGER" || body.action === "REMOVE_BLOGGER";
  const dev = await requireDeveloper({ passwordOnly: roleAction });
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found");

  let summary = "";
  switch (body.action) {
    case "GRANT":
    case "RESTORE":
      await setAccess(userId, "ACTIVE", body.reason);
      summary = `access → ACTIVE`;
      break;
    case "BLOCK":
      await setAccess(userId, "BLOCKED", body.reason);
      summary = `access → BLOCKED (auto trading stopped)`;
      break;
    case "SUSPEND":
      await setAccess(userId, "SUSPENDED", body.reason);
      summary = `access → SUSPENDED (auto trading stopped)`;
      break;
    case "BLOCK_AUTO":
      await prisma.userSettings.update({ where: { userId }, data: { autoTradingBlocked: true, autoTradingEnabled: false } });
      summary = "auto trading blocked";
      break;
    case "UNBLOCK_AUTO":
      await prisma.userSettings.update({ where: { userId }, data: { autoTradingBlocked: false } });
      summary = "auto trading unblocked (user must start it again)";
      break;
    case "ALLOW_SIGNALS":
      await prisma.userSettings.update({ where: { userId }, data: { signalsAllowed: true } });
      summary = "signals allowed";
      break;
    case "DENY_SIGNALS":
      await prisma.userSettings.update({ where: { userId }, data: { signalsAllowed: false } });
      summary = "signals denied";
      break;
    case "MAKE_BLOGGER":
      await setBloggerRole(userId, true, body.reason);
      summary = "role → BLOGGER (referral not required, Admin Panel access)";
      break;
    case "REMOVE_BLOGGER":
      await setBloggerRole(userId, false, body.reason);
      summary = "role → USER (referral rule applies again)";
      break;
    case "RECHECK": {
      const r = await verifyReferral(userId);
      summary = `referral re-check: ${r.check.status} → ${r.status}`;
      break;
    }
  }
  await audit({
    action: `ACCESS_${body.action}`,
    developerId: dev.id,
    targetUserId: userId,
    description: `${summary}. Reason: ${body.reason}`,
    metadata: { previous: user.accessStatus, previousRole: user.role, actor: dev.role },
    ip: clientIp(await headers()),
  });
  return json({ ok: true, summary });
});
