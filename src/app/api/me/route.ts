import { json, requireUser, route } from "@/lib/api";
import { getPlatformSettings } from "@/lib/services/settings";
import { env } from "@/lib/env";
import { isDemoLocked } from "@/lib/services/payments";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser();
  const settings = await getPlatformSettings();
  const unread = await import("@/lib/db").then(({ prisma }) =>
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  );
  return json({
    id: user.id,
    binodexUserId: user.binodexUserId,
    email: user.email,
    username: user.username,
    avatar: user.avatar,
    language: user.language,
    accessStatus: user.accessStatus,
    role: user.role,
    tokenBalance: user.tokenBalance?.balance ?? 0,
    connection: user.binodexAccount?.connectionStatus ?? null,
    tradingPermission: user.binodexAccount?.tradingPermission ?? "UNKNOWN",
    tradingAvailable: settings.tradingAccessActivated && user.binodexAccount?.tradingPermission !== "DENIED",
    demoMode: env.demoMode,
    demoLocked: await isDemoLocked(user, settings.demoRequiresDeposit),
    unreadNotifications: unread,
  });
});
