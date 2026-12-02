import { ApiError, json, readJson, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { parseRisk, userSettingsSchema } from "@/lib/validation";
import { activity } from "@/lib/services/journal";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser();
  const s = user.settings;
  return json({
    username: user.username,
    language: user.language,
    tradingMode: s?.tradingMode ?? "SIGNAL",
    accountType: s?.accountType ?? "DEMO",
    autoTradingEnabled: s?.autoTradingEnabled ?? false,
    autoTradingBlocked: s?.autoTradingBlocked ?? false,
    signalsAllowed: s?.signalsAllowed ?? true,
    allowManagedTrading: s?.allowManagedTrading ?? false,
    riskSettings: parseRisk(s?.riskSettings),
  });
});

export const PUT = route(async (req) => {
  const user = await requireUser();
  const body = userSettingsSchema.parse(await readJson(req));
  if (body.accountType === "REAL" && user.settings?.accountType !== "REAL" && !body.confirmReal) {
    throw new ApiError(400, "CONFIRM_REAL", "Switching to the real account requires explicit confirmation");
  }
  // Changing mode away from AUTO always stops auto trading.
  const stopAuto = body.tradingMode === "SIGNAL" || body.riskSettings !== undefined || body.accountType !== undefined;
  await prisma.$transaction(async (tx) => {
    await tx.userSettings.update({
      where: { userId: user.id },
      data: {
        ...(body.tradingMode ? { tradingMode: body.tradingMode } : {}),
        ...(body.accountType ? { accountType: body.accountType } : {}),
        ...(body.allowManagedTrading !== undefined ? { allowManagedTrading: body.allowManagedTrading } : {}),
        ...(body.language ? { language: body.language } : {}),
        ...(body.riskSettings ? { riskSettings: body.riskSettings } : {}),
        ...(stopAuto ? { autoTradingEnabled: false } : {}),
      },
    });
    if (body.username || body.language) {
      await tx.user.update({
        where: { id: user.id },
        data: { ...(body.username ? { username: body.username } : {}), ...(body.language ? { language: body.language } : {}) },
      });
    }
  });
  await activity(user.id, "SETTINGS", "Settings updated", { fields: Object.keys(body), autoStopped: stopAuto });
  return json({ ok: true, autoStopped: stopAuto && Boolean(user.settings?.autoTradingEnabled) });
});
