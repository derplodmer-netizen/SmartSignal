import { prisma } from "@/lib/db";
import { getPlatformSettings } from "./settings";
import { preflight } from "./trading";

/**
 * Managed trading (Developer Panel). A trade is placed on a user's account ONLY if the user has
 * explicitly enabled "Allow managed trading" in their settings. Blocked accounts are always skipped.
 */
export interface ManagedCheckRow {
  userId: string;
  binodexUserId: string;
  username: string;
  accountType: "DEMO" | "REAL";
  tokenBalance: number;
  eligible: boolean;
  reason: string | null;
}

export async function prepareManaged(userIds: string[]): Promise<ManagedCheckRow[]> {
  const settings = await getPlatformSettings(true);
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    include: { settings: true, binodexAccount: true, tokenBalance: true },
  });
  return users.map((u) => {
    const block = u.settings
      ? preflight(
          "MANAGED",
          {
            accessStatus: u.accessStatus,
            connectionStatus: u.binodexAccount?.connectionStatus ?? null,
            tradingPermission: u.binodexAccount?.tradingPermission ?? null,
            canTrade: u.binodexAccount?.canTrade ?? null,
            autoTradingBlocked: u.settings.autoTradingBlocked,
            signalsAllowed: u.settings.signalsAllowed,
            allowManagedTrading: u.settings.allowManagedTrading,
            tokenBalance: u.tokenBalance?.balance ?? 0,
          },
          settings,
        )
      : { code: "NO_SETTINGS", message: "No settings" };
    return {
      userId: u.id,
      binodexUserId: u.binodexUserId,
      username: u.username,
      accountType: u.settings?.accountType ?? "DEMO",
      tokenBalance: u.tokenBalance?.balance ?? 0,
      eligible: !block,
      reason: block?.code ?? null,
    };
  });
}
