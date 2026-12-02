import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { getPlatformSettings } from "@/lib/services/settings";
import { Badge, Card, CardHeader, Stat } from "@/components/ui";
import { AccessBadge, AccessNotice, BinodexBalanceCard, PageTitle, TokenHistoryChart, TradingStatusNotice } from "@/components/dashboard/widgets";
import { TradeRows } from "@/components/dashboard/trade-rows";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const user = (await getCurrentUser())!;
  const { t } = await getT();
  const settings = await getPlatformSettings();
  const [total, wins, losses, last, txs] = await Promise.all([
    prisma.trade.count({ where: { userId: user.id } }),
    prisma.trade.count({ where: { userId: user.id, status: "WON" } }),
    prisma.trade.count({ where: { userId: user.id, status: "LOST" } }),
    prisma.trade.findMany({ where: { userId: user.id }, orderBy: { openedAt: "desc" }, take: 8 }),
    prisma.tokenTransaction.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, take: 200, select: { createdAt: true, balanceAfter: true } }),
  ]);
  const decided = wins + losses;
  const winRate = decided ? Math.round((wins / decided) * 1000) / 10 : null;
  const tradingAvailable = settings.tradingAccessActivated && user.binodexAccount?.tradingPermission !== "DENIED";

  return (
    <div className="space-y-6">
      <PageTitle title={t("dash.overview.title")} subtitle={t("dash.overview.statsNote")} />
      <AccessNotice status={user.accessStatus} />
      <TradingStatusNotice tradingAvailable={tradingAvailable} connection={user.binodexAccount?.connectionStatus ?? null} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt className="text-xs text-muted">{t("dash.overview.binodexId")}</dt><dd className="mt-1 font-mono text-white">{user.binodexUserId}</dd></div>
            <div><dt className="text-xs text-muted">{t("dash.overview.email")}</dt><dd className="mt-1 truncate text-white">{user.email}</dd></div>
            <div><dt className="text-xs text-muted">{t("dash.overview.access")}</dt><dd className="mt-1"><AccessBadge status={user.accessStatus} /></dd></div>
            <div>
              <dt className="text-xs text-muted">{t("dash.overview.mode")}</dt>
              <dd className="mt-1 flex items-center gap-2">
                <Badge tone="blue">{user.settings?.tradingMode === "AUTO" ? "AUTO TRADING" : "SIGNAL TRADING"}</Badge>
                <Badge tone={user.settings?.accountType === "REAL" ? "red" : "yellow"}>{user.settings?.accountType === "REAL" ? t("dash.trading.real") : t("dash.trading.demo")}</Badge>
              </dd>
            </div>
          </dl>
        </Card>
        <Stat label={t("dash.overview.tokens")} value={user.tokenBalance?.balance ?? 0} hint={t("dash.overview.notMoneyNote")} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={t("dash.overview.trades")} value={total} />
        <Stat label={t("dash.overview.wins")} value={wins} tone="green" />
        <Stat label={t("dash.overview.losses")} value={losses} tone="red" />
        <Stat label={t("dash.overview.winRate")} value={winRate === null ? "—" : `${winRate}%`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title={t("dash.overview.lastTrades")} />
          <TradeRows
            trades={last.map((tr) => ({
              id: tr.id,
              binodexTradeId: tr.binodexTradeId,
              openedAt: tr.openedAt.toISOString(),
              pair: tr.pair,
              direction: tr.direction,
              expiry: tr.expiry,
              mode: tr.mode,
              status: tr.status,
              result: tr.result === null ? null : Number(tr.result),
              tokensUsed: tr.tokensUsed,
              isDemo: tr.isDemo,
            }))}
            compact
          />
        </Card>
        <div className="space-y-4">
          <BinodexBalanceCard />
          <TokenHistoryChart points={txs.map((x) => ({ t: x.createdAt.toISOString(), v: x.balanceAfter }))} />
        </div>
      </div>
    </div>
  );
}
