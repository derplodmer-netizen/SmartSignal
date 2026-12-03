"use client";

import { ArrowDownRight, ArrowUpRight, Lock, Radar, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, CardHeader, Field, Input, Modal, Select, useToast } from "@/components/ui";
import { TradingBot, TradingViewChart } from "./market-visual";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch, cn, fmtExpiry, newId } from "@/lib/utils";

export interface PairInfo {
  id: number;
  symbol: string;
  type: string;
  isOtc: boolean;
  tvSymbol?: string | null;
  payout: number;
  digits: number;
  durations: number[];
  open: boolean;
}

interface MarketView {
  assetId: number;
  pair: string;
  expiry: number;
  direction: "UP" | "DOWN";
  strength: number;
  price: number;
  reason: string;
  auto: boolean;
  isOtc?: boolean;
  issuedAt: number;
  validForSec: number;
}

type Outcome = { status: string; code?: string; message?: string; binodexTradeId?: string };

const AUTO = "auto";

/**
 * Trade terminal (SIGNAL TRADING).
 * Default: "Auto pair" — the bot picks the strongest pair itself. The user can still pick a pair.
 * Trades are sent via POST /api/trades only after explicit confirmation.
 */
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
  const { t, locale } = useI18n();
  const toast = useToast();
  const [choice, setChoice] = useState<string>(AUTO); // "auto" or pair id
  const [expiry, setExpiry] = useState(60);
  const [amount, setAmount] = useState(String(defaultAmount));
  const [view, setView] = useState<MarketView | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [confirm, setConfirm] = useState<{ direction: "UP" | "DOWN"; commandId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);

  // A signal from the signals feed opens the terminal on that pair.
  useEffect(() => {
    const id = preset?.assetId ?? (preset?.pair ? pairs.find((p) => p.symbol === preset.pair)?.id : undefined);
    if (id) setChoice(String(id));
    if (preset?.expiry) setExpiry(preset.expiry);
  }, [preset, pairs]);

  const isAuto = choice === AUTO;
  const manualPair = isAuto ? null : pairs.find((p) => p.id === Number(choice)) ?? null;
  // The pair the trade goes to: picked by the user, or by the bot in auto mode.
  const pair = isAuto ? (view ? pairs.find((p) => p.id === view.assetId) ?? null : null) : manualPair;
  const tradeExpiry = isAuto ? view?.expiry ?? expiry : expiry;

  const expiryOptions = useMemo(() => {
    if (manualPair) return manualPair.durations;
    const all = new Set<number>();
    for (const p of pairs) for (const d of p.durations) all.add(d);
    const list = Array.from(all).sort((a, b) => a - b);
    return list.length ? list : [60];
  }, [manualPair, pairs]);
  useEffect(() => {
    if (!expiryOptions.includes(expiry)) setExpiry(expiryOptions.includes(60) ? 60 : expiryOptions[0]);
  }, [expiryOptions, expiry]);

  useEffect(() => {
    if (!view) return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [view]);
  const secondsLeft = view ? Math.max(0, view.validForSec - Math.floor((Date.now() - view.issuedAt) / 1000)) : 0;
  const live = Boolean(view && secondsLeft > 0);

  // Last price for OTC pairs (official pairs show the TradingView chart instead).
  const showBot = !pair || pair.isOtc || !pair.tvSymbol;
  const quotes = useFetch<{ candles: Array<[number, number, number, number, number]> }>(pair && showBot ? `/api/market/chart?assetId=${pair.id}&interval=1m&limit=10` : null, [pair?.id, showBot]);
  useEffect(() => {
    if (!pair || !showBot) return;
    const id = setInterval(() => quotes.reload(), 15_000);
    return () => clearInterval(id);
  }, [pair, showBot, quotes.reload]);
  const lastPrice = quotes.data?.candles.at(-1)?.[4];

  function pickPair(value: string) {
    setChoice(value);
    setView(null);
  }
  function pickExpiry(value: number) {
    setExpiry(value);
    setView(null);
  }

  async function getSignal() {
    setAnalyzing(true);
    const res = await apiFetch<MarketView>(`/api/signals/analyze?assetId=${isAuto ? AUTO : choice}&expiry=${expiry}`);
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
        expiry: tradeExpiry,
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

  const caption = pair ? `${pair.symbol} · ${pair.payout}%` : isAuto ? t("dash.trading.terminal.botThinking") : undefined;

  return (
    <Card>
      <CardHeader
        title={t("dash.trading.terminal.title")}
        subtitle={pair ? `${pair.symbol} · ${pair.payout}% · ${pair.isOtc ? "OTC" : t("dash.trading.terminal.officialOne")}` : t("dash.trading.terminal.autoPair")}
      />
      <div className="grid gap-5 p-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="h-72 rounded-2xl border border-white/5 bg-ink-950/60 p-2 lg:h-auto lg:min-h-[22rem]">
          {showBot || !pair?.tvSymbol ? (
            <TradingBot
              caption={caption}
              price={lastPrice !== undefined && pair ? lastPrice.toFixed(pair.digits) : undefined}
              otc={pair?.isOtc ? { label: t("dash.trading.terminal.otcLabel", { pair: pair.symbol }), hint: t("dash.trading.terminal.otcHint") } : undefined}
            />
          ) : (
            <TradingViewChart symbol={pair.tvSymbol} locale={locale} />
          )}
        </div>

        <div className="space-y-3">
          <Field label={t("dash.trading.terminal.pair")}>
            <Select value={choice} onChange={(e) => pickPair(e.target.value)}>
              <option value={AUTO}>{t("dash.trading.terminal.autoPair")}</option>
              {pairs.some((p) => !p.isOtc) && (
                <optgroup label={t("dash.trading.terminal.official")}>
                  {pairs.filter((p) => !p.isOtc).map((p) => (
                    <option key={p.id} value={p.id} disabled={!p.open}>
                      {p.symbol} · {p.payout}%{!p.open ? ` · ${t("dash.trading.terminal.closedMarket")}` : ""}
                    </option>
                  ))}
                </optgroup>
              )}
              {pairs.some((p) => p.isOtc) && (
                <optgroup label="OTC">
                  {pairs.filter((p) => p.isOtc).map((p) => (
                    <option key={p.id} value={p.id} disabled={!p.open}>
                      {p.symbol} · {p.payout}%{!p.open ? ` · ${t("dash.trading.terminal.closedMarket")}` : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Field>
          <Field label={t("dash.trading.terminal.expiry")}>
            <Select value={isAuto && view ? view.expiry : expiry} onChange={(e) => pickExpiry(Number(e.target.value))}>
              {(isAuto && view && !expiryOptions.includes(view.expiry) ? [...expiryOptions, view.expiry] : expiryOptions).map((d) => (
                <option key={d} value={d}>{fmtExpiry(d, t)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("dash.trading.terminal.amount")} error={amount && !amountValid ? t("errors.VALIDATION") : null}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} aria-invalid={!amountValid} />
          </Field>

          <Button className="h-11 w-full" loading={analyzing} disabled={!isAuto && (!manualPair || !manualPair.open)} onClick={getSignal}>
            {isAuto ? <Sparkles className="h-4 w-4" /> : <Radar className="h-4 w-4" />}
            {view ? t("dash.trading.terminal.refreshSignal") : t("dash.trading.terminal.getSignal")}
          </Button>
          {!view && isAuto && <p className="text-xs text-muted">{t("dash.trading.terminal.autoHint")}</p>}
          {view && (
            <div className={cn("rounded-2xl border p-3", !live ? "border-white/10 opacity-60" : view.direction === "UP" ? "border-profit/40 bg-profit/10" : "border-loss/40 bg-loss/10")} aria-live="polite">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("flex items-center gap-1.5 text-lg font-bold", view.direction === "UP" ? "text-profit" : "text-loss")}>
                  {view.direction === "UP" ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
                  {view.direction === "UP" ? t("common.up") : t("common.down")}
                </span>
                <span className="flex items-center gap-1.5 text-xs text-muted">
                  {(view.isOtc ?? pair?.isOtc) && <span className="rounded bg-amber-400 px-1 py-px text-[10px] font-bold text-ink-950">OTC</span>}
                  {view.pair} · {fmtExpiry(view.expiry, t)}
                </span>
              </div>
              {view.auto && <div className="mt-1 text-xs text-signal">{t("dash.trading.terminal.botPicked", { pair: view.pair })}</div>}
              <div className="mt-1 text-xs text-white/80">{t("dash.trading.terminal.strength", { value: view.strength })} · {view.reason}</div>
              <div className="mt-1 text-[11px] text-muted">{live ? t("dash.trading.terminal.signalValid", { sec: secondsLeft }) : t("dash.trading.terminal.signalExpired")}</div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              variant="ghost"
              className={cn("h-12 bg-profit font-bold text-ink-950 hover:bg-profit/90 hover:text-ink-950", live && view?.direction === "UP" && "ring-2 ring-profit ring-offset-2 ring-offset-ink-950")}
              disabled={disabled}
              onClick={() => setConfirm({ direction: "UP", commandId: newId() })}
            >
              {canTrade ? <ArrowUpRight className="h-5 w-5" /> : <Lock className="h-4 w-4" />}{t("common.up")}
            </Button>
            <Button
              variant="danger"
              className={cn("h-12", live && view?.direction === "DOWN" && "ring-2 ring-loss ring-offset-2 ring-offset-ink-950")}
              disabled={disabled}
              onClick={() => setConfirm({ direction: "DOWN", commandId: newId() })}
            >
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
            expiry: fmtExpiry(tradeExpiry, t),
            amount: amountNum.toFixed(2),
            account: accountType === "REAL" ? t("dash.trading.real") : t("dash.trading.demo"),
          })}
        </p>
      </Modal>
    </Card>
  );
}
