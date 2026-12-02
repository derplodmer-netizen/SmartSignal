"use client";

import { ArrowLeft, Coins, KeyRound, PlugZap } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton, Table, Td } from "@/components/ui";
import { AccessBadge, PageTitle } from "@/components/dashboard/widgets";
import { TradeRows, type TradeRow } from "@/components/dashboard/trade-rows";
import { AccessModal, TokenModal } from "@/components/dev/modals";
import { useI18n } from "@/lib/i18n/client";
import { useFetch } from "@/lib/hooks";
import { apiFetch, money } from "@/lib/utils";

interface Card_ {
  user: {
    id: string; binodexUserId: string; email: string; username: string; language: string; role: "USER" | "BLOGGER"; accessStatus: string; accessReason: string | null;
    isPartnerClient: boolean; referralVerifiedAt: string | null; createdAt: string; lastActiveAt: string | null; tokenBalance: number;
    settings: { tradingMode: string; accountType: string; autoTradingEnabled: boolean; autoTradingBlocked: boolean; signalsAllowed: boolean; allowManagedTrading: boolean } | null;
    binodex: { connectionStatus: string; tradingPermission: string; tokenExpiresAt: string; lastError: string | null } | null;
  };
  payments: Array<{ id: string; binodexPaymentId: string; amountUsd: number; creditedTokens: number; createdAt: string }>;
  tokenTxs: Array<{ id: string; type: string; amount: number; balanceAfter: number; description: string; createdAt: string }>;
  trades: TradeRow[];
  audit: Array<{ id: string; action: string; description: string; createdAt: string }>;
  activity: Array<{ id: string; type: string; message: string; createdAt: string }>;
}

export default function DevUserCard() {
  const { id } = useParams<{ id: string }>();
  const { t, fmtDate } = useI18n();
  const res = useFetch<Card_>(`/api/developer/users/${id}`, [id]);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [conn, setConn] = useState<{ connected: boolean; reason?: string; balances?: { real: { available: number }; demo: { available: number } }; openTrades?: Array<{ id: number; symbol?: string; action: string; amount: number; close_timestamp: number }> } | null>(null);
  const [checking, setChecking] = useState(false);

  async function checkConnection() {
    setChecking(true);
    const r = await apiFetch<typeof conn>(`/api/developer/users/${id}/binodex`);
    setChecking(false);
    setConn(r.ok ? r.data : { connected: false, reason: r.code });
  }

  if (!res.data) return <Skeleton className="h-96" />;
  const { user } = res.data;
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4 py-2 text-sm"><dt className="text-muted">{label}</dt><dd className="text-right text-white">{value}</dd></div>
  );

  return (
    <div className="space-y-5">
      <Link href="/developer/users" className="inline-flex items-center gap-1 text-sm text-muted hover:text-white"><ArrowLeft className="h-4 w-4" />{t("common.back")}</Link>
      <PageTitle
        title={`${t("dev.users.card")}: ${user.username}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setTokenOpen(true)}><Coins className="h-4 w-4" />{t("dev.menu.tokens")}</Button>
            <Button variant="outline" onClick={() => setAccessOpen(true)}><KeyRound className="h-4 w-4" />{t("dev.menu.access")}</Button>
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-semibold">{t("dev.users.info")}</h3>
          <dl className="divide-y divide-white/[0.04]">
            {row(t("dev.users.cols.binodexId"), <span className="font-mono">{user.binodexUserId}</span>)}
            {row("Email", user.email)}
            {row(t("dev.users.cols.registered"), fmtDate(user.createdAt))}
            {row(t("dev.users.cols.lastActive"), user.lastActiveAt ? fmtDate(user.lastActiveAt) : "—")}
            {row(t("dev.users.cols.role"), user.role === "BLOGGER" ? <Badge tone="yellow">{t("dev.roleBlogger")}</Badge> : <Badge>{t("dev.roleUser")}</Badge>)}
            {row(t("dev.users.cols.access"), <AccessBadge status={user.accessStatus} />)}
            {user.accessReason && row("·", <span className="text-xs text-muted">{user.accessReason}</span>)}
            {row(t("dev.users.cols.tokens"), <span className="font-mono">{user.tokenBalance}</span>)}
          </dl>
        </Card>
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-semibold">{t("dev.users.mode")}</h3>
          <dl className="divide-y divide-white/[0.04]">
            {row(t("dev.users.mode"), <Badge tone="blue">{user.settings?.tradingMode}</Badge>)}
            {row(t("dash.trading.account"), <Badge tone={user.settings?.accountType === "REAL" ? "red" : "yellow"}>{user.settings?.accountType}</Badge>)}
            {row(t("dev.users.cols.auto"), user.settings?.autoTradingBlocked ? <Badge tone="red">BLOCKED</Badge> : user.settings?.autoTradingEnabled ? <Badge tone="green">ON</Badge> : <Badge>OFF</Badge>)}
            {row(t("dev.menu.signals"), user.settings?.signalsAllowed ? <Badge tone="green">{t("common.yes")}</Badge> : <Badge tone="red">{t("common.no")}</Badge>)}
            {row(t("dev.users.managedConsent"), user.settings?.allowManagedTrading ? <Badge tone="green">{t("common.yes")}</Badge> : <Badge>{t("common.no")}</Badge>)}
          </dl>
        </Card>
        <Card className="p-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{t("dev.users.connection")}</h3>
            <Button size="sm" variant="outline" loading={checking} onClick={checkConnection}><PlugZap className="h-3.5 w-3.5" />{t("dev.users.checkConnection")}</Button>
          </div>
          <dl className="divide-y divide-white/[0.04]">
            {row("Status", <Badge tone={user.binodex?.connectionStatus === "CONNECTED" ? "green" : "red"}>{user.binodex?.connectionStatus ?? "—"}</Badge>)}
            {row("Trading", <Badge tone={user.binodex?.tradingPermission === "DENIED" ? "red" : "gray"}>{user.binodex?.tradingPermission ?? "—"}</Badge>)}
            {conn && row("Live", conn.connected ? <span className="font-mono text-xs">R {money(conn.balances?.real.available ?? 0)} · D {money(conn.balances?.demo.available ?? 0)}</span> : <Badge tone="red">{conn.reason}</Badge>)}
          </dl>
          {conn?.connected && (
            <div className="mt-3">
              <div className="mb-1 text-xs text-muted">{t("dev.users.openPositions")}: {conn.openTrades?.length ?? 0}</div>
              {(conn.openTrades ?? []).slice(0, 5).map((p) => (
                <div key={p.id} className="flex justify-between text-xs"><span>{p.symbol ?? p.id} {p.action}</span><span className="font-mono">{money(p.amount)}</span></div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card><CardHeader title={t("dev.users.trades")} /><TradeRows trades={res.data.trades} /></Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("dev.users.payments")} />
          <Table head={[t("dash.deposit.cols.date"), t("dash.deposit.cols.id"), "USD", t("dash.deposit.cols.tokens")]} empty={res.data.payments.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}>
            {res.data.payments.map((p) => (
              <tr key={p.id}><Td className="text-muted">{fmtDate(p.createdAt)}</Td><Td className="font-mono">{p.binodexPaymentId}</Td><Td className="font-mono">${p.amountUsd.toFixed(2)}</Td><Td className="font-mono text-profit">+{p.creditedTokens}</Td></tr>
            ))}
          </Table>
        </Card>
        <Card>
          <CardHeader title={t("dev.users.debits")} />
          <Table head={[t("dash.tokens.cols.date"), t("dash.tokens.cols.type"), t("dash.tokens.cols.amount"), t("dash.tokens.cols.after"), t("dash.tokens.cols.reason")]} empty={res.data.tokenTxs.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}>
            {res.data.tokenTxs.map((x) => (
              <tr key={x.id}><Td className="text-muted">{fmtDate(x.createdAt)}</Td><Td><Badge tone={x.amount > 0 ? "green" : "red"}>{t(`dash.tokens.types.${x.type}`)}</Badge></Td><Td className="font-mono">{x.amount > 0 ? "+" : ""}{x.amount}</Td><Td className="font-mono">{x.balanceAfter}</Td><Td className="max-w-[200px] truncate text-muted">{x.description}</Td></tr>
            ))}
          </Table>
        </Card>
        <Card>
          <CardHeader title={t("dev.users.admin")} />
          <ul className="max-h-80 divide-y divide-white/[0.04] overflow-y-auto">
            {res.data.audit.length === 0 ? <EmptyState text={t("common.empty")} /> : res.data.audit.map((a) => (
              <li key={a.id} className="px-5 py-3 text-sm"><div className="flex justify-between"><Badge>{a.action}</Badge><span className="text-[11px] text-muted">{fmtDate(a.createdAt)}</span></div><div className="mt-1 text-white/80">{a.description}</div></li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title={t("dev.users.activity")} />
          <ul className="max-h-80 divide-y divide-white/[0.04] overflow-y-auto">
            {res.data.activity.length === 0 ? <EmptyState text={t("common.empty")} /> : res.data.activity.map((a) => (
              <li key={a.id} className="px-5 py-3 text-sm"><div className="flex justify-between"><Badge>{a.type}</Badge><span className="text-[11px] text-muted">{fmtDate(a.createdAt)}</span></div><div className="mt-1 text-white/80">{a.message}</div></li>
            ))}
          </ul>
        </Card>
      </div>

      <TokenModal user={tokenOpen ? { id: user.id, username: user.username, tokenBalance: user.tokenBalance } : null} onClose={() => setTokenOpen(false)} onDone={res.reload} />
      <AccessModal user={accessOpen ? { id: user.id, username: user.username } : null} onClose={() => setAccessOpen(false)} onDone={res.reload} />
    </div>
  );
}
