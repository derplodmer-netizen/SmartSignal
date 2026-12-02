import { ApiError, json, readJson, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { autoTradingSchema } from "@/lib/validation";
import { getPlatformSettings } from "@/lib/services/settings";
import { preflight } from "@/lib/services/trading";
import { activity } from "@/lib/services/journal";

export const dynamic = "force-dynamic";

/** Status + journal of automatic operations. */
export const GET = route(async () => {
  const user = await requireUser();
  const [log, commands] = await Promise.all([
    prisma.activityLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.tradingCommand.findMany({
      where: { userId: user.id, source: "AUTO" },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { commandId: true, status: true, error: true, payload: true, createdAt: true, executedAt: true },
    }),
  ]);
  return json({
    enabled: user.settings?.autoTradingEnabled ?? false,
    blocked: user.settings?.autoTradingBlocked ?? false,
    log,
    commands,
  });
});

/** Start requires explicit user action + risk acceptance; Stop is instant and always allowed. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const body = autoTradingSchema.parse(await readJson(req));

  if (body.action === "stop") {
    await prisma.userSettings.update({ where: { userId: user.id }, data: { autoTradingEnabled: false } });
    await prisma.tradingCommand.updateMany({
      where: { userId: user.id, source: "AUTO", status: "PENDING" },
      data: { status: "SKIPPED", error: "stopped by user" },
    });
    await activity(user.id, "AUTO_STOP", "Auto trading stopped by user");
    return json({ ok: true, enabled: false });
  }

  if (!body.acceptRisk) throw new ApiError(400, "ACCEPT_RISK", "You must accept the auto trading risk disclosure");
  if (user.settings?.tradingMode !== "AUTO") throw new ApiError(400, "MODE_NOT_AUTO", "Select AUTO TRADING mode first");
  const settings = await getPlatformSettings(true);
  const blocked = preflight(
    "AUTO",
    {
      accessStatus: user.accessStatus,
      connectionStatus: user.binodexAccount?.connectionStatus ?? null,
      tradingPermission: user.binodexAccount?.tradingPermission ?? null,
      canTrade: user.binodexAccount?.canTrade ?? null,
      autoTradingBlocked: user.settings?.autoTradingBlocked ?? false,
      signalsAllowed: user.settings?.signalsAllowed ?? true,
      allowManagedTrading: true,
      tokenBalance: user.tokenBalance?.balance ?? 0,
    },
    settings,
  );
  if (blocked) throw new ApiError(409, blocked.code, blocked.message);
  await prisma.userSettings.update({ where: { userId: user.id }, data: { autoTradingEnabled: true } });
  await activity(user.id, "AUTO_START", `Auto trading started (${user.settings.accountType})`);
  return json({ ok: true, enabled: true });
});
