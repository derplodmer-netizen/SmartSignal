import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { Card, CardHeader, EmptyState, Stat } from "@/components/ui";
import { PageTitle } from "@/components/dashboard/widgets";

export const dynamic = "force-dynamic";

/** Private statistics of the signed-in user only (never published). */
export default async function ResultsPage() {
  const user = (await getCurrentUser())!;
  const { t } = await getT();
  const closed = await prisma.trade.findMany({
    where: { userId: user.id, status: { in: ["WON", "LOST", "DRAW"] } },
    select: { pair: true, mode: true, status: true, result: true, isDemo: true },
  });

  type Agg = { total: number; won: number; lost: number; pnl: number };
  const group = (key: (x: (typeof closed)[number]) => string) => {
    const map = new Map<string, Agg>();
    for (const x of closed) {
      const k = key(x);
      const a = map.get(k) ?? { total: 0, won: 0, lost: 0, pnl: 0 };
      a.total++;
      if (x.status === "WON") a.won++;
      if (x.status === "LOST") a.lost++;
      a.pnl += Number(x.result ?? 0);
      map.set(k, a);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  };
  const byPair = group((x) => x.pair);
  const byMode = group((x) => `${x.mode} · ${x.isDemo ? t("dash.trading.demo") : t("dash.trading.real")}`);
  const won = closed.filter((x) => x.status === "WON").length;
  const lost = closed.filter((x) => x.status === "LOST").length;
  const rate = won + lost ? Math.round((won / (won + lost)) * 1000) / 10 : null;

  const table = (rows: Array<[string, Agg]>) =>
    rows.length === 0 ? (
      <EmptyState text={t("dash.overview.noTrades")} />
    ) : (
      <div className="divide-y divide-white/[0.04]">
        {rows.map(([k, a]) => (
          <div key={k} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-5 py-3 text-sm">
            <span className="font-medium text-white">{k}</span>
            <span className="text-muted">{a.total}</span>
            <span className="font-mono text-muted">{a.won + a.lost ? Math.round((a.won / (a.won + a.lost)) * 100) : 0}%</span>
            <span className={`font-mono font-semibold ${a.pnl >= 0 ? "text-profit" : "text-loss"}`}>{a.pnl >= 0 ? "+" : ""}${a.pnl.toFixed(2)}</span>
          </div>
        ))}
      </div>
    );

  return (
    <div className="space-y-6">
      <PageTitle title={t("dash.results.title")} subtitle={t("dash.results.text")} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={t("dash.overview.trades")} value={closed.length} />
        <Stat label={t("dash.overview.wins")} value={won} tone="green" />
        <Stat label={t("dash.overview.losses")} value={lost} tone="red" />
        <Stat label={t("dash.overview.winRate")} value={rate === null ? "—" : `${rate}%`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title={t("dash.results.byPair")} />{table(byPair)}</Card>
        <Card><CardHeader title={t("dash.results.byMode")} />{table(byMode)}</Card>
      </div>
    </div>
  );
}
