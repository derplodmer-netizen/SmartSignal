"use client";

import { ArrowDownRight, ArrowUpRight, ExternalLink, Radio, Zap } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, Notice, Select, Skeleton, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch, useStream } from "@/lib/hooks";
import { cn, fmtExpiry } from "@/lib/utils";

interface SignalItem {
  id: string;
  assetId: number | null;
  pair: string;
  direction: "UP" | "DOWN";
  expiry: number;
  comment: string | null;
  status: "PENDING" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  result: "WIN" | "LOSS" | "DRAW" | null;
  startAt: string | null;
  publishedAt: string | null;
  tradeLink: string;
  source: "MANUAL" | "AUTO";
}

export function SignalsBoard({ canTrade }: { canTrade: boolean }) {
  const { t, fmtDate } = useI18n();
  const toast = useToast();
  const [scope, setScope] = useState<"live" | "history">("live");
  const [pair, setPair] = useState("");
  const res = useFetch<{ signalsAllowed: boolean; signals: SignalItem[] }>(`/api/signals?scope=${scope}${pair ? `&pair=${encodeURIComponent(pair)}` : ""}`, [scope, pair]);

  useStream({
    signals: (d) => {
      if ((d as { changed?: boolean }).changed) {
        res.reload();
        if (scope === "live") toast("info", t("dash.signals.newSignal"));
      }
    },
  });

  const pairs = useMemo(() => Array.from(new Set((res.data?.signals ?? []).map((s) => s.pair))).sort(), [res.data]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-2xl border border-white/10 bg-ink-900 p-1">
          {(["live", "history"] as const).map((s) => (
            <button key={s} onClick={() => setScope(s)} className={cn("rounded-xl px-4 py-2 text-sm font-semibold", scope === s ? "bg-signal text-white" : "text-muted hover:text-white")}>
              {t(`dash.signals.${s}`)}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-56">
          <Select value={pair} onChange={(e) => setPair(e.target.value)} aria-label={t("dash.signals.pair")}>
            <option value="">{t("dash.signals.allPairs")}</option>
            {pairs.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
        </div>
      </div>

      {res.data && !res.data.signalsAllowed && <Notice tone="warn">{t("dash.signals.notAllowed")}</Notice>}
      {res.error && <Notice tone="error">{errorText(t, res.error.code, res.error.message)}</Notice>}

      {!res.data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : res.data.signals.length === 0 ? (
        <Card><EmptyState text={t("dash.signals.empty")} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {res.data.signals.map((s) => {
            const up = s.direction === "UP";
            const statusTone = s.status === "ACTIVE" ? "green" : s.status === "PENDING" ? "yellow" : s.status === "CANCELLED" ? "gray" : "blue";
            const qs = new URLSearchParams({ signal: s.id, pair: s.pair, expiry: String(s.expiry), ...(s.assetId ? { assetId: String(s.assetId) } : {}) });
            return (
              <Card key={s.id} className={cn("flex flex-col p-5", s.status === "ACTIVE" && "border-signal/25")}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted"><Radio className="h-3.5 w-3.5" />{t("dash.signals.pair")}</div>
                    <div className="mt-1 text-lg font-bold text-white">{s.pair}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {s.source === "AUTO" && <Badge tone="blue">{t("dash.signals.sourceAuto")}</Badge>}
                    <Badge tone={statusTone}>{t(`dash.signals.statuses.${s.status}`)}</Badge>
                  </div>
                </div>
                <div className={cn("mt-4 flex items-center justify-between rounded-xl px-3 py-2.5", up ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss")}>
                  <span className="flex items-center gap-1.5 text-base font-bold">{up ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}{up ? t("common.up") : t("common.down")}</span>
                  <span className="font-mono text-sm">{fmtExpiry(s.expiry, t)}</span>
                </div>
                <dl className="mt-4 space-y-1.5 text-xs">
                  <div className="flex justify-between"><dt className="text-muted">{t("dash.signals.published")}</dt><dd>{s.publishedAt ? fmtDate(s.publishedAt) : "—"}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">{t("dash.signals.start")}</dt><dd>{s.startAt ? fmtDate(s.startAt) : "—"}</dd></div>
                  {s.result && (
                    <div className="flex justify-between"><dt className="text-muted">{t("dash.signals.result")}</dt><dd><Badge tone={s.result === "WIN" ? "green" : s.result === "LOSS" ? "red" : "gray"}>{t(`dash.signals.results.${s.result}`)}</Badge></dd></div>
                  )}
                </dl>
                {s.comment && <p className="mt-3 rounded-xl bg-ink-900/70 p-3 text-xs leading-relaxed text-white/80">{s.comment}</p>}
                {s.status === "ACTIVE" && (
                  <div className="mt-auto space-y-2 pt-4">
                    {canTrade && res.data!.signalsAllowed ? (
                      <Link href={`/dashboard/trading?${qs}`}><Button className="w-full"><Zap className="h-4 w-4" />{t("dash.signals.openTrade")}</Button></Link>
                    ) : null}
                    <a href={s.tradeLink} target="_blank" rel="noopener noreferrer" className="block">
                      <Button variant="outline" className="w-full"><ExternalLink className="h-4 w-4" />{t("dash.signals.openOnBinodex")}</Button>
                    </a>
                    <p className="text-[11px] leading-relaxed text-muted/80">{t("dash.signals.linkNote")}</p>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
