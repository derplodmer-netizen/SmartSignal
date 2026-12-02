import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { getPlatformSettings } from "@/lib/services/settings";
import { PageTitle } from "@/components/dashboard/widgets";
import { DepositView } from "@/components/dashboard/deposit-view";

export const dynamic = "force-dynamic";

export default async function DepositPage() {
  const user = (await getCurrentUser())!;
  const { t } = await getT();
  const s = await getPlatformSettings();
  return (
    <div>
      <PageTitle title={t("dash.deposit.title")} />
      <DepositView
        rates={{ tokensPerUsd: s.tokensPerUsd, minDepositUsd: s.minDepositUsd }}
        enabled={user.binodexAccount?.connectionStatus === "CONNECTED"}
      />
    </div>
  );
}
