"use client";

import { Badge, Skeleton, Stat } from "@/components/ui";
import { PageTitle } from "@/components/dashboard/widgets";
import { useI18n } from "@/lib/i18n/client";
import { useFetch } from "@/lib/hooks";

interface Overview {
  users: number; active: number; pending: number; blocked: number; autoOn: number; trades24: number; openTrades: number;
  tokensInCirculation: number; payments24: number; failed24: number; tradingAccessActivated: boolean;
}

export default function DevOverview() {
  const { t } = useI18n();
  const { data } = useFetch<Overview>("/api/developer/overview");
  const o = (k: string) => t(`dev.overview.${k}`);
  return (
    <div>
      <PageTitle
        title={t("dev.menu.overview")}
        action={data && <Badge tone={data.tradingAccessActivated ? "green" : "yellow"}>{o("tradingAccess")}: {data.tradingAccessActivated ? o("activated") : o("notActivated")}</Badge>}
      />
      {!data ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Stat label={o("users")} value={data.users} />
          <Stat label={o("active")} value={data.active} tone="green" />
          <Stat label={o("pending")} value={data.pending} />
          <Stat label={o("blocked")} value={data.blocked} tone="red" />
          <Stat label={o("autoOn")} value={data.autoOn} />
          <Stat label={o("trades24")} value={data.trades24} />
          <Stat label={o("openTrades")} value={data.openTrades} />
          <Stat label={o("tokens")} value={data.tokensInCirculation} />
          <Stat label={o("payments24")} value={data.payments24} />
          <Stat label={o("failed24")} value={data.failed24} tone={data.failed24 ? "red" : undefined} />
        </div>
      )}
    </div>
  );
}
