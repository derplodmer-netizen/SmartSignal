import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { getPlatformSettings } from "@/lib/services/settings";
import { PageTitle } from "@/components/dashboard/widgets";
import { SignalsBoard } from "@/components/dashboard/signals-board";

export const dynamic = "force-dynamic";

export default async function SignalsPage() {
  const user = (await getCurrentUser())!;
  const { t } = await getT();
  const settings = await getPlatformSettings();
  const canTrade =
    settings.tradingAccessActivated &&
    user.binodexAccount?.tradingPermission !== "DENIED" &&
    user.binodexAccount?.connectionStatus === "CONNECTED" &&
    user.accessStatus === "ACTIVE";
  return (
    <div>
      <PageTitle title={t("dash.signals.title")} />
      <SignalsBoard canTrade={canTrade} />
    </div>
  );
}
