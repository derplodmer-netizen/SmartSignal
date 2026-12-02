"use client";

import { ArrowDownRight, ArrowUpRight, Lock, Radar } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { Button, Card, CardHeader, Field, Input, Modal, Select, Skeleton, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch, cn, fmtExpiry, newId } from "@/lib/utils";

export interface PairInfo {
  id: number;
  symbol: string;
  type: string;
  isOtc: boolean;
  payout: number;
  digits: number;
  durations: number[];
  open: boolean;
}

interface MarketView {
  pair: string;
  expiry: number;
  direction: "UP" | "DOWN";
  strength: number;
  price: number;
  reason: string;
  issuedAt: number;
  validForSec: number;
}

type Outcome = { status: string; code?: string; message?: string; binodexTradeId?: string };

/** Manual trade terminal. Sends a real trade via POST /api/trades only after explicit confirmation. */
export function ManualTerminal({
  pairs,
  canTrade,
  accountType,
  defaultAmount,
  preset,
  onTraded,
}: {
  pairs: PairInfo[];
  canTrade: boolean;
  accountType: "DEMO" | "REAL";
  defaultAmount: number;
  preset?: { assetId?: number; pair?: string; direction?: "UP" | "DOWN"; expiry?: number; signalId?: string } | null;
  onTraded?: () => void;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [assetId, setAssetId] = useState<number | null>(null);
  const [expiry, setExpiry] = useState(60);
  const [amount, setAmount] = useState(String(defaultAmount));
  const [confirm, setConfirm] = useState<{ direction: "UP" | "DOWN"; commandId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<MarketView | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (preset?.assetId) setAssetId(preset.assetId);
    else if (preset?.pair) setAssetId(pairs.find((p) => p.symbol === preset.pair)?.id ?? null);
    if (preset?.expiry) setExpiry(preset.expiry);
  }, [preset, pairs]);

  useEffect(() => {
    if (assetId === null && pairs.length) setAssetId(pairs.find((p) => p.open)?.id ?? pairs[0].id);
  }, [pairs, assetId]);

  const pair = pairs.find((p) => p.id === assetId) ?? null;
  useEffect(() => {
    if (pair && !pair.durations.includes(expiry)) setExpiry(pair.durations[0] ?? 60);
  }, [pair, expiry]);

  const chart = useFetch<{ candles: Array<[number, number, number, number, number]> }>(assetId ? `/api/market/chart?assetId=${assetId}&interval=1m&limit=90` : null, [assetId]);
  useEffect(() => {
    if (!assetId) return;
    const id = setInterval(() => chart.reload(), 15_000);
    return () => clearInterval(id);
  }, [assetId, chart.reload]);
  const series = useMemo(() => (chart.data?.candles ?? []).map((c) => ({ t: c[0], v: c[4] })), [chart.data]);
  const last = series.at(-1)?.v;

  // A signal belongs to one pair + expiry; changing either clears it.
  useEffect(() => setView(null), [assetId, expiry]);
  useEffect(() => {
    if (!view) return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [view]);
  const secondsLeft = view ? Math.max(0, view.validForSec - Math.floor((Date.now() - view.issuedAt) / 1000)) : 0;
  void tick;

  async function analyze() {
    if (!pair) return;
    setAnalyzing(true);
    const res = await apiFetch<MarketView>(`/api/signals/analyze?assetId=${pair.id}&expiry=${expiry}`);
    setAnalyzing(false);
    if (res.ok) setView({ ...res.data, issuedAt: Date.now() });
    else toast("error", errorText(t, res.code, res.message));
  }

  const amountNum = Number(amount);
  const amountValid = Number.isFinite(amountNum) && amountNum > 0 && amountNum <= 100000;
  const disabled = !canTrade || !pair || !pair.open || !amountValid;

  async function place() {
    if (!confirm || !pair) return;
    setBusy(true);
    const res = await apiFetch<Outcome>("/api/trades", {
      method: "POST",
      json: {
        commandId: confirm.commandId,
        signalId: preset?.signalId,
        assetId: pair.id,
        direction: confirm.direction,
        expiry,
        amount: amountNum,
        confirm: true,
      },
    });
    setBusy(false);
    setConfirm(null);
    if (res.ok) {
      if (res.data.status === "SUCCEEDED") toast("success", t("dash.trading.terminal.opened", { id: res.data.binodexTradeId ?? "" }));
      else if (res.data.status === "DUPLICATE") toast("info", t("dash.trading.terminal.duplicate"));
      onTraded?.();
    } else {
      toast("error", errorText(t, res.code, res.message));
    }
  }

  return (
    <Card>
      <CardHeader title={t("dash.trading.terminal.title")} subtitle={pair ? `${pair.symbol} · ${pair.payout}%` : undefined} />
      <div className="grid gap-5 p-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-white/5 bg-ink-950/60 p-3">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-xs text-muted">{t("dash.trading.terminal.chart")}</span>
            {last !== undefined && <span className="font-mono text-lg font-semibold">{last.toFixed(pair?.digits ?? 5)}</span>}
          </div>
          <div className="h-52">
            {chart.loading && !chart.data ? (
              <Skeleton className="h-full" />
            ) : series.length < 2 ? (
              <div className="grid h-full place-items-center text-sm text-muted">{t("dash.trading.terminal.noChart")}</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <defs>
                    <linearGradient id="term" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3d7bff" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#3d7bff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <YAxis domain={["dataMin", "dataMax"]} hide />
                  <Tooltip contentStyle={{ background: "#0d1119", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, fontSize: 12 }} labelFormatter={() => ""} formatter={(v: number) => v.toFixed(pair?.digits ?? 5)} />
                  <Area type="monotone" dataKey="v" stroke="#3d7bff" strokeWidth={2} fill="url(#term)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <Field label={t("dash.trading.terminal.pair")}>
            <Select value={assetId ?? ""} onChange={(e) => setAssetId(Number(e.target.value))}>
              {pairs.map((p) => (
                <option key={p.id} value={p.id} disabled={!p.open}>
                  {p.symbol} · {p.payout}%{!p.open ? ` · ${t("dash.trading.terminal.closedMarket")}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("dash.trading.terminal.expiry")}>
            <Select value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>
              {(pair?.durations ?? [60]).map((d) => <option key={d} value={d}>{fmtExpiry(d, t)}</option>)}
            </Select>
          </Field>
          <Field label={t("dash.trading.terminal.amount")} error={amount && !amountValid ? t("errors.VALIDATION") : null}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} aria-invalid={!amountValid} />
          </Field>
          <Button variant="outline" className="h-11 w-full" loading={analyzing} disabled={!pair || !pair.open} onClick={analyze}>
            <Radar className="h-4 w-4" /> {view ? t("dash.trading.terminal.refreshSignal") : t("dash.trading.terminal.getSignal")}
          </Button>
          {view && (
            <div className={cn("rounded-2xl border p-3", secondsLeft === 0 ? "border-white/10 opacity-60" : view.direction === "UP" ? "border-profit/40 bg-profit/10" : "border-loss/40 bg-loss/10")} aria-live="polite">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("flex items-center gap-1.5 text-lg font-bold", view.direction === "UP" ? "text-profit" : "text-loss")}>
                  {view.direction === "UP" ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
                  {view.direction === "UP" ? t("common.up") : t("common.down")}
                </span>
                <span className="text-xs text-muted">{view.pair} · {fmtExpiry(view.expiry, t)}</span>
              </div>
              <div className="mt-1 text-xs text-white/80">{t("dash.trading.terminal.strength", { value: view.strength })} · {view.reason}</div>
              <div className="mt-1 text-[11px] text-muted">
                {secondsLeft > 0 ? t("dash.trading.terminal.signalValid", { sec: secondsLeft }) : t("dash.trading.terminal.signalExpired")}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button variant="ghost" className={cn("h-12 bg-profit font-bold text-ink-950 hover:bg-profit/90 hover:text-ink-950", view && secondsLeft > 0 && view.direction === "UP" && "ring-2 ring-profit ring-offset-2 ring-offset-ink-950")} disabled={disabled} onClick={() => setConfirm({ direction: "UP", commandId: newId() })}>
              {canTrade ? <ArrowUpRight className="h-5 w-5" /> : <Lock className="h-4 w-4" />}{t("common.up")}
            </Button>
            <Button variant="danger" className={cn("h-12", view && secondsLeft > 0 && view.direction === "DOWN" && "ring-2 ring-loss ring-offset-2 ring-offset-ink-950")} disabled={disabled} onClick={() => setConfirm({ direction: "DOWN", commandId: newId() })}>
              {canTrade ? <ArrowDownRight className="h-5 w-5" /> : <Lock className="h-4 w-4" />}{t("common.down")}
            </Button>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(confirm)}
        onClose={() => !busy && setConfirm(null)}
        title={t("dash.trading.terminal.confirmTitle")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)} disabled={busy}>{t("common.cancel")}</Button>
            <Button variant={confirm?.direction === "DOWN" ? "danger" : "primary"} loading={busy} onClick={place}>{t("common.confirm")}</Button>
          </>
        }
      >
        <p className={cn("text-sm", accountType === "REAL" ? "text-red-100" : "text-white/90")}>
          {t("dash.trading.terminal.confirmText", {
            pair: pair?.symbol ?? "",
            direction: confirm?.direction === "UP" ? t("common.up") : t("common.down"),
            expiry: fmtExpiry(expiry, t),
            amount: amountNum.toFixed(2),
            account: accountType === "REAL" ? t("dash.trading.real") : t("dash.trading.demo"),
          })}
        </p>
      </Modal>
    </Card>
  );
}
