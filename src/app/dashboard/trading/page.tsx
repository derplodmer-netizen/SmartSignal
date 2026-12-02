import { Suspense } from "react";
import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { getPlatformSettings } from "@/lib/services/settings";
import { AccessNotice, PageTitle, TradingStatusNotice } from "@/components/dashboard/widgets";
import { TradingPanel } from "@/components/dashboard/trading-panel";
import { Skeleton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function TradingPage() {
  const user = (await getCurrentUser())!;
  const { t } = await getT();
  const settings = await getPlatformSettings();
  const tradingAvailable = settings.tradingAccessActivated && user.binodexAccount?.tradingPermission !== "DENIED";
  const connected = user.binodexAccount?.connectionStatus === "CONNECTED";
  const canTrade = tradingAvailable && connected && user.accessStatus === "ACTIVE";
  return (
    <div className="space-y-6">
      <PageTitle title={t("dash.trading.title")} />
      <AccessNotice status={user.accessStatus} />
      <TradingStatusNotice tradingAvailable={tradingAvailable} connection={user.binodexAccount?.connectionStatus ?? null} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <TradingPanel canTrade={canTrade} />
      </Suspense>
    </div>
  );
}
