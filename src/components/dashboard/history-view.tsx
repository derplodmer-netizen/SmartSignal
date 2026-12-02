"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, CardHeader, Skeleton } from "@/components/ui";
import { TradeRows, type TradeRow } from "./trade-rows";
import { useI18n } from "@/lib/i18n/client";
import { useFetch, useStream } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const FILTERS = ["all", "won", "lost", "auto", "manual"] as const;

export function HistoryView() {
  const { t } = useI18n();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [page, setPage] = useState(0);
  const res = useFetch<{ total: number; items: Array<TradeRow & { openedAt: string }>; series: Array<{ t: string | null; value: number }> }>(
    `/api/trades?filter=${filter}&page=${page}`,
    [filter, page],
  );
  useStream({ trades: () => res.reload() });
  const pages = res.data ? Math.max(1, Math.ceil(res.data.total / 25)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => { setFilter(f); setPage(0); }}
            className={cn("rounded-xl border px-3.5 py-1.5 text-sm", filter === f ? "border-signal/50 bg-signal/10 font-semibold text-signal" : "border-white/10 text-muted hover:text-white")}
          >
            {t(`dash.history.filters.${f}`)}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader title={t("dash.history.chart")} />
        <div className="h-60 p-4">
          {!res.data ? (
            <Skeleton className="h-full" />
          ) : res.data.series.length < 2 ? (
            <div className="grid h-full place-items-center text-sm text-muted">{t("common.empty")}</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={res.data.series}>
                <defs>
                  <linearGradient id="cum" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3d7bff" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#3d7bff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,.04)" vertical={false} />
                <XAxis dataKey="t" hide />
                <YAxis width={48} tick={{ fill: "#8b95a9", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "#0d1119", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, fontSize: 12 }} labelFormatter={(l) => (l ? new Date(String(l)).toLocaleString() : "")} />
                <Area type="monotone" dataKey="value" stroke="#3d7bff" strokeWidth={2} fill="url(#cum)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card>
        {!res.data ? <div className="p-5"><Skeleton className="h-40" /></div> : <TradeRows trades={res.data.items} />}
        {res.data && pages > 1 && (
          <div className="flex items-center justify-end gap-2 border-t border-white/5 px-4 py-3 text-sm text-muted">
            <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("common.prev")}</Button>
            <span>{t("common.page")} {page + 1}/{pages}</span>
            <Button size="sm" variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>{t("common.next")}</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
