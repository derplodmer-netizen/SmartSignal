"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Button, Card, CardHeader, Notice, Skeleton, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch, money } from "@/lib/utils";

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function AccessBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const tone = status === "ACTIVE" ? "green" : status === "BLOCKED" || status === "NOT_REFERRAL" ? "red" : "yellow";
  return <Badge tone={tone}>{t(`dash.access.status.${status}`)}</Badge>;
}

/** Shows why access is not active and lets the user re-run the Partner API check. */
export function AccessNotice({ status }: { status: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (status === "ACTIVE") return null;
  async function recheck() {
    setBusy(true);
    const res = await apiFetch<{ accessStatus: string }>("/api/access/recheck", { method: "POST" });
    setBusy(false);
    if (res.ok) {
      toast("info", t("dash.access.rechecked"));
      router.refresh();
    } else toast("error", errorText(t, res.code, res.message));
  }
  if (status === "BLOCKED") return <Notice tone="error">{t("dash.access.blockedText")}</Notice>;
  if (status === "SUSPENDED") return <Notice tone="warn">{t("dash.access.suspendedText")}</Notice>;
  const pending = status === "PENDING_VERIFICATION";
  return (
    <Notice
      tone={pending ? "warn" : "error"}
      title={pending ? t("dash.access.pendingTitle") : t("dash.access.notReferralTitle")}
      action={<Button size="sm" variant="outline" loading={busy} onClick={recheck}><RefreshCw className="h-3.5 w-3.5" />{t("dash.access.recheck")}</Button>}
    >
      {pending ? t("dash.access.pendingText") : t("dash.access.notReferralText")}
    </Notice>
  );
}

/** Integration status: explains when trading access is not activated or the session expired. */
export function TradingStatusNotice({ tradingAvailable, connection }: { tradingAvailable: boolean; connection: string | null }) {
  const { t } = useI18n();
  if (connection && connection !== "CONNECTED") {
    return (
      <Notice tone="error" title={t("dash.tradingStatus.reauthTitle")} action={<a href="/api/auth/login"><Button size="sm">{t("common.loginWithBinodex")}</Button></a>}>
        {t("dash.tradingStatus.reauthText")}
      </Notice>
    );
  }
  if (!tradingAvailable) {
    return (
      <Notice tone="info" title={t("dash.tradingStatus.notActivatedTitle")}>
        {t("dash.tradingStatus.notActivatedText")}
      </Notice>
    );
  }
  return null;
}

interface AccountData {
  binodexUserId: number;
  minTradeAmount: number;
  real: { available: number; held: number; total: number };
  demo: { available: number; held: number; total: number };
}

/** Real Binodex balances (separate from internal tokens) + demo refill. */
export function BinodexBalanceCard() {
  const { t } = useI18n();
  const toast = useToast();
  const { data, error, loading, reload } = useFetch<AccountData>("/api/binodex/account");
  const [busy, setBusy] = useState(false);

  async function topup() {
    setBusy(true);
    const res = await apiFetch<{ ok: boolean; code?: string; retryAfter?: number }>("/api/binodex/demo-topup", { method: "POST" });
    setBusy(false);
    if (!res.ok) return toast("error", errorText(t, res.code, res.message));
    if (res.data.ok) {
      toast("success", t("dash.overview.demoTopupDone"));
      reload();
    } else if (res.data.code === "DEMO_LOCKED") toast("info", t("errors.DEMO_LOCKED"));
    else if (res.data.code === "DEMO_TOPUP_COOLDOWN") toast("info", t("dash.overview.demoTopupCooldown", { n: Math.ceil((res.data.retryAfter ?? 600) / 60) }));
    else toast("info", t("dash.overview.demoTopupLimit"));
  }

  return (
    <Card>
      <CardHeader
        title={t("dash.overview.binodexBalance")}
        subtitle={t("dash.overview.notMoneyNote")}
        action={<button onClick={reload} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-white" aria-label={t("common.refresh")}><RefreshCw className="h-4 w-4" /></button>}
      />
      <div className="grid grid-cols-2 gap-3 p-5">
        {loading && !data ? (
          <>
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </>
        ) : error ? (
          <div className="col-span-2 text-sm text-loss">{errorText(t, error.code, error.message)}</div>
        ) : data ? (
          <>
            <div className="rounded-xl bg-ink-900 p-3">
              <div className="text-xs text-muted">{t("dash.overview.real")}</div>
              <div className="mt-1 font-mono text-lg font-semibold">{money(data.real.available)}</div>
            </div>
            <div className="rounded-xl bg-ink-900 p-3">
              <div className="flex items-center justify-between text-xs text-muted">{t("dash.overview.demoAcc")}<Badge tone="yellow">DEMO</Badge></div>
              <div className="mt-1 font-mono text-lg font-semibold">{money(data.demo.available)}</div>
              {data.demo.total <= 10 && (
                <Button size="sm" variant="outline" className="mt-2 w-full" loading={busy} onClick={topup}>{t("dash.overview.demoTopup")}</Button>
              )}
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}

export function TokenHistoryChart({ points }: { points: Array<{ t: string; v: number }> }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader title={t("dash.overview.tokenHistory")} />
      <div className="h-56 p-4">
        {points.length < 2 ? (
          <div className="grid h-full place-items-center text-sm text-muted">{t("common.empty")}</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points}>
              <XAxis dataKey="t" hide />
              <YAxis width={40} tick={{ fill: "#8b95a9", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "#0d1119", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, fontSize: 12 }} labelFormatter={(l) => new Date(String(l)).toLocaleString()} />
              <Line type="stepAfter" dataKey="v" stroke="#3d7bff" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}
