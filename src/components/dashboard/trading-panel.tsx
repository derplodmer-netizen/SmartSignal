"use client";

import { Bot, Hand, Lock, Play, Square } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, Skeleton, Table, Td, useToast } from "@/components/ui";
import { ManualTerminal, type PairInfo } from "./terminal";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch, cn, fmtExpiry, money } from "@/lib/utils";

interface Settings {
  tradingMode: "AUTO" | "SIGNAL";
  accountType: "DEMO" | "REAL";
  autoTradingEnabled: boolean;
  autoTradingBlocked: boolean;
  riskSettings: { pairs: string[]; expiries: number[]; amount: number; maxTradesPerDay: number; dailyLossLimit: number; maxRiskAmount: number };
}

export function TradingPanel({ canTrade }: { canTrade: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const search = useSearchParams();
  const settings = useFetch<Settings>("/api/settings");
  const me = useFetch<{ demoLocked?: boolean }>("/api/me");
  const pairsRes = useFetch<{ pairs: PairInfo[] }>("/api/market/pairs");
  const pairs = useMemo(() => pairsRes.data?.pairs ?? [], [pairsRes.data]);
  const [confirmReal, setConfirmReal] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const preset = useMemo(() => {
    const assetId = Number(search.get("assetId")) || undefined;
    const expiry = Number(search.get("expiry")) || undefined;
    const signalId = search.get("signal") ?? undefined;
    const pair = search.get("pair") ?? undefined;
    return assetId || pair ? { assetId, pair, expiry, signalId } : null;
  }, [search]);

  async function save(patch: Record<string, unknown>) {
    const res = await apiFetch<{ autoStopped: boolean }>("/api/settings", { method: "PUT", json: patch });
    if (!res.ok) {
      toast("error", errorText(t, res.code, res.message));
      return false;
    }
    if (res.data.autoStopped) toast("info", t("dash.trading.auto.savedStopped"));
    else toast("success", t("common.saved"));
    await settings.reload();
    return true;
  }

  if (!settings.data) return <Skeleton className="h-96" />;
  const s = settings.data;
  // DEMO trading opens only after the first deposit.
  const demoLocked = s.accountType === "DEMO" && Boolean(me.data?.demoLocked);
  const tradeAllowed = canTrade && !demoLocked;

  return (
    <div className="space-y-6">
      {/* Mode + account */}
      <Card className="p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-2 text-xs font-medium text-muted">{t("dash.trading.chooseMode")}</div>
            <div className="inline-flex rounded-2xl border border-white/10 bg-ink-900 p-1">
              {(["AUTO", "SIGNAL"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => s.tradingMode !== m && save({ tradingMode: m })}
                  className={cn("flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition", s.tradingMode === m ? "bg-signal text-white" : "text-muted hover:text-white")}
                >
                  {m === "AUTO" ? <Bot className="h-4 w-4" /> : <Hand className="h-4 w-4" />}
                  {m === "AUTO" ? "AUTO TRADING" : "SIGNAL TRADING"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 text-xs font-medium text-muted">{t("dash.trading.account")}</div>
            <div className="inline-flex rounded-2xl border border-white/10 bg-ink-900 p-1">
              <button onClick={() => s.accountType !== "DEMO" && save({ accountType: "DEMO" })} className={cn("flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold", s.accountType === "DEMO" ? "bg-amber-400 text-ink-950" : "text-muted hover:text-white")}>{me.data?.demoLocked && <Lock className="h-3.5 w-3.5" />}{t("dash.trading.demo")}</button>
              <button onClick={() => s.accountType !== "REAL" && setConfirmReal(true)} className={cn("rounded-xl px-4 py-2 text-sm font-semibold", s.accountType === "REAL" ? "bg-loss text-white" : "text-muted hover:text-white")}>{t("dash.trading.real")}</button>
            </div>
          </div>
        </div>
      </Card>

      {demoLocked && (
        <Card className="flex flex-col gap-4 border-amber-400/30 bg-amber-400/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300"><Lock className="h-5 w-5" /></span>
            <div>
              <div className="font-semibold text-white">{t("dash.trading.demoLocked.title")}</div>
              <p className="mt-1 text-sm text-white/75">{t("dash.trading.demoLocked.text")}</p>
            </div>
          </div>
          <Link href="/dashboard/deposit" className="shrink-0">
            <Button className="bg-amber-400 text-ink-950 hover:bg-amber-300">{t("dash.trading.demoLocked.cta")}</Button>
          </Link>
        </Card>
      )}

      {s.tradingMode === "AUTO" ? (
        <AutoTrading settings={s} pairs={pairs} canTrade={tradeAllowed} onSave={save} reload={settings.reload} />
      ) : (
        <>
          <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-mono font-bold">{t("dash.trading.signal.title")}</div>
              <p className="mt-1 text-sm text-muted">{t("dash.trading.signal.desc")}</p>
            </div>
            <Link href="/dashboard/signals"><Button variant="outline">{t("dash.trading.signal.go")}</Button></Link>
          </Card>
          <ManualTerminal pairs={pairs} canTrade={tradeAllowed} accountType={s.accountType} defaultAmount={s.riskSettings.amount} preset={preset} onTraded={() => setRefreshKey((k) => k + 1)} />
        </>
      )}

      <OpenPositions refreshKey={refreshKey} accountType={s.accountType} />

      <Modal
        open={confirmReal}
        onClose={() => setConfirmReal(false)}
        title={t("dash.trading.confirmRealTitle")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReal(false)}>{t("common.cancel")}</Button>
            <Button variant="danger" onClick={async () => (await save({ accountType: "REAL", confirmReal: true })) && setConfirmReal(false)}>{t("common.confirm")}</Button>
          </>
        }
      >
        <p className="text-sm text-red-100">{t("dash.trading.confirmRealText")}</p>
      </Modal>
    </div>
  );
}

function AutoTrading({ settings, pairs, canTrade, onSave, reload }: { settings: Settings; pairs: PairInfo[]; canTrade: boolean; onSave: (p: Record<string, unknown>) => Promise<boolean>; reload: () => Promise<void> }) {
  const { t, fmtDate } = useI18n();
  const toast = useToast();
  const [risk, setRisk] = useState(settings.riskSettings);
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const journal = useFetch<{ log: Array<{ id: string; type: string; message: string; createdAt: string }>; diagnostics?: Diagnostics }>("/api/auto-trading");
  useEffect(() => setRisk(settings.riskSettings), [settings.riskSettings]);
  useEffect(() => {
    const id = setInterval(() => journal.reload(), 10_000);
    return () => clearInterval(id);
  }, [journal.reload]);

  const allExpiries = [15, 30, 60, 120, 180, 300, 900, 1800, 3600];
  const valid = risk.amount > 0 && risk.maxTradesPerDay >= 1 && risk.dailyLossLimit > 0 && risk.maxRiskAmount > 0;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function startStop(action: "start" | "stop") {
    setBusy(true);
    const res = await apiFetch("/api/auto-trading", { method: "POST", json: { action, acceptRisk: accept } });
    setBusy(false);
    if (!res.ok) toast("error", errorText(t, res.code, res.message));
    else toast(action === "start" ? "success" : "info", action === "start" ? t("dash.trading.auto.running") : t("dash.trading.auto.stopped"));
    await reload();
    journal.reload();
  }

  const num = (k: keyof Settings["riskSettings"], label: string, step = "1") => (
    <Field label={label}>
      <Input type="number" min={0} step={step} value={String(risk[k])} onChange={(e) => setRisk({ ...risk, [k]: Number(e.target.value) })} />
    </Field>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
      <Card>
        <CardHeader
          title={<span className="font-mono">{t("dash.trading.auto.title")}</span>}
          subtitle={t("dash.trading.auto.desc")}
          action={
            settings.autoTradingBlocked ? <Badge tone="red">{t("dash.trading.auto.blocked")}</Badge> :
            settings.autoTradingEnabled ? <Badge tone="green"><span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-signal" />{t("dash.trading.auto.running")}</Badge> :
            <Badge>{t("dash.trading.auto.stopped")}</Badge>
          }
        />
        <div className="space-y-5 p-5">
          <div>
            <div className="mb-2 text-xs font-medium text-muted">{t("dash.trading.auto.pairs")} <span className="text-muted/60">· {t("dash.trading.auto.pairsHint")}</span></div>
            <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
              {pairs.slice(0, 60).map((p) => (
                <button key={p.id} onClick={() => setRisk({ ...risk, pairs: toggle(risk.pairs, p.symbol) })} className={cn("rounded-lg border px-2 py-1 text-xs", risk.pairs.includes(p.symbol) ? "border-signal/50 bg-signal/10 text-signal" : "border-white/10 text-white/70 hover:border-white/25")}>
                  {p.symbol}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 text-xs font-medium text-muted">{t("dash.trading.auto.expiries")} <span className="text-muted/60">· {t("dash.trading.auto.expiriesHint")}</span></div>
            <div className="flex flex-wrap gap-1.5">
              {allExpiries.map((e) => (
                <button key={e} onClick={() => setRisk({ ...risk, expiries: toggle(risk.expiries, e) })} className={cn("rounded-lg border px-2.5 py-1 text-xs", risk.expiries.includes(e) ? "border-signal/50 bg-signal/10 text-signal" : "border-white/10 text-white/70 hover:border-white/25")}>
                  {fmtExpiry(e, t)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {num("amount", t("dash.trading.auto.amount"), "0.01")}
            {num("maxTradesPerDay", t("dash.trading.auto.maxTrades"))}
            {num("dailyLossLimit", t("dash.trading.auto.dailyLoss"), "0.01")}
            {num("maxRiskAmount", t("dash.trading.auto.maxRisk"), "0.01")}
          </div>
          <Button variant="secondary" disabled={!valid} onClick={() => onSave({ riskSettings: risk })}>{t("dash.trading.auto.save")}</Button>

          <div className="rounded-2xl border border-white/[0.06] bg-ink-900/60 p-4">
            {!settings.autoTradingEnabled && (
              <label className="mb-4 flex items-start gap-3 text-sm text-white/85">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-[#3d7bff]" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
                {t("dash.trading.auto.acceptRisk")}
              </label>
            )}
            <div className="flex flex-wrap gap-3">
              <Button size="lg" disabled={!canTrade || settings.autoTradingEnabled || settings.autoTradingBlocked || !accept} loading={busy} onClick={() => startStop("start")}>
                <Play className="h-4 w-4" /> {t("dash.trading.auto.start")}
              </Button>
              <Button size="lg" variant="danger" disabled={!settings.autoTradingEnabled} loading={busy} onClick={() => startStop("stop")}>
                <Square className="h-4 w-4" /> {t("dash.trading.auto.stop")}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <div className="space-y-6">
      {journal.data?.diagnostics && <AutoDiagnostics d={journal.data.diagnostics} running={settings.autoTradingEnabled} />}
      <Card>
        <CardHeader title={t("dash.trading.auto.journal")} />
        <div className="max-h-[560px] overflow-y-auto">
          {!journal.data ? (
            <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : journal.data.log.length === 0 ? (
            <EmptyState text={t("dash.trading.auto.noJournal")} />
          ) : (
            <ul className="divide-y divide-white/[0.04]">
              {journal.data.log.map((l) => (
                <li key={l.id} className="px-5 py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={l.type.includes("FAIL") ? "red" : l.type.includes("OPEN") || l.type.includes("START") ? "green" : l.type.includes("SKIP") ? "yellow" : "gray"}>{l.type}</Badge>
                    <span className="text-[11px] text-muted">{fmtDate(l.createdAt)}</span>
                  </div>
                  <div className="mt-1 text-white/85">{l.message}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
      </div>
    </div>
  );
}

interface Diagnostics {
  workerOnline: boolean;
  workerSeenAt: number | null;
  generatorEnabled: boolean;
  generatorMode: string;
  tradingAccess: boolean;
  demoMode: boolean;
  accessActive: boolean;
  binodexConnected: boolean;
  tokens: number;
  tokensNeeded: number;
  lastSignal: { pair: string; direction: "UP" | "DOWN"; createdAt: string; source: string } | null;
  lastCommand: { status: string; error: string | null; at: string } | null;
}

/** Checklist that explains why auto trades are or aren't being opened. */
function AutoDiagnostics({ d, running }: { d: Diagnostics; running: boolean }) {
  const { t, fmtDate } = useI18n();
  const k = (key: string, vars?: Record<string, string | number>) => t(`dash.trading.diag.${key}`, vars);
  const rows: Array<{ ok: boolean; warn?: boolean; label: string; hint?: string }> = [
    { ok: running, label: k("running"), hint: running ? undefined : k("runningHint") },
    { ok: d.workerOnline, label: k("worker"), hint: d.workerOnline ? undefined : k("workerHint") },
    { ok: d.generatorEnabled, label: k("generator"), hint: d.generatorEnabled ? undefined : k("generatorHint") },
    { ok: d.tradingAccess, label: k("tradingAccess"), hint: d.tradingAccess ? undefined : k("tradingAccessHint") },
    { ok: !d.demoMode, warn: d.demoMode, label: k("demoMode"), hint: d.demoMode ? k("demoModeHint") : undefined },
    { ok: d.accessActive && d.binodexConnected, label: k("account"), hint: d.accessActive && d.binodexConnected ? undefined : k("accountHint") },
    { ok: d.tokens >= d.tokensNeeded, label: k("tokens", { have: d.tokens, need: d.tokensNeeded }), hint: d.tokens >= d.tokensNeeded ? undefined : k("tokensHint") },
  ];
  return (
    <Card>
      <CardHeader title={k("title")} />
      <ul className="divide-y divide-white/[0.04]">
        {rows.map((r) => (
          <li key={r.label} className="flex items-start gap-3 px-5 py-2.5 text-sm">
            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", r.ok ? "bg-profit" : r.warn ? "bg-amber-400" : "bg-loss")} />
            <div>
              <div className="text-white/90">{r.label}</div>
              {r.hint && <div className="text-xs text-muted">{r.hint}</div>}
            </div>
          </li>
        ))}
        <li className="px-5 py-2.5 text-xs text-muted">
          {d.lastSignal ? k("lastSignal", { pair: d.lastSignal.pair, dir: d.lastSignal.direction === "UP" ? t("common.up") : t("common.down"), at: fmtDate(d.lastSignal.createdAt) }) : k("noSignals")}
          {d.lastCommand && <div className="mt-1">{k("lastTrade", { status: d.lastCommand.status, at: fmtDate(d.lastCommand.at) })}{d.lastCommand.error ? ` — ${d.lastCommand.error}` : ""}</div>}
        </li>
      </ul>
    </Card>
  );
}

function OpenPositions({ refreshKey, accountType }: { refreshKey: number; accountType: "DEMO" | "REAL" }) {
  const { t, fmtDate } = useI18n();
  const res = useFetch<{ trades: Array<{ id: number; symbol?: string; asset_id: number; action: "up" | "down"; amount: number; payout: number; open_price: number; open_timestamp: number; close_timestamp: number; is_demo?: boolean }> }>(
    `/api/binodex/trades?status=open&demo=${accountType === "DEMO"}`,
    [refreshKey, accountType],
  );
  useEffect(() => {
    const id = setInterval(() => res.reload(), 10_000);
    return () => clearInterval(id);
  }, [res.reload]);
  const c = (k: string) => t(`dash.history.cols.${k}`);
  return (
    <Card>
      <CardHeader title={t("dash.trading.positions")} />
      {res.error ? (
        <div className="p-5 text-sm text-loss">{errorText(t, res.error.code, res.error.message)}</div>
      ) : !res.data ? (
        <div className="p-5"><Skeleton className="h-20" /></div>
      ) : (
        <Table head={[c("id"), c("pair"), c("direction"), c("date"), "Exp.", "$"]} empty={res.data.trades.length === 0 ? <EmptyState text={t("dash.trading.noPositions")} /> : undefined}>
          {res.data.trades.map((tr) => (
            <tr key={tr.id}>
              <Td className="font-mono text-xs text-muted">{tr.id}</Td>
              <Td>{tr.symbol ?? `#${tr.asset_id}`}</Td>
              <Td><span className={tr.action === "up" ? "text-signal" : "text-loss"}>{tr.action === "up" ? t("common.up") : t("common.down")}</span></Td>
              <Td className="text-muted">{fmtDate(tr.open_timestamp)}</Td>
              <Td className="text-muted">{fmtDate(tr.close_timestamp)}</Td>
              <Td className="font-mono">{money(tr.amount)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
