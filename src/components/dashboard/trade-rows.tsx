"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Badge, EmptyState, Table, Td } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { cn, fmtExpiry, money } from "@/lib/utils";

export interface TradeRow {
  id: string;
  binodexTradeId: string | null;
  openedAt: string;
  pair: string;
  direction: "UP" | "DOWN";
  expiry: number;
  mode: "AUTO" | "SIGNAL" | "MANAGED";
  status: "OPEN" | "WON" | "LOST" | "DRAW";
  result: number | null;
  tokensUsed: number;
  isDemo: boolean;
}

export function TradeRows({ trades, compact }: { trades: TradeRow[]; compact?: boolean }) {
  const { t, fmtDate } = useI18n();
  const c = (k: string) => t(`dash.history.cols.${k}`);
  const head = compact
    ? [c("date"), c("pair"), c("direction"), c("status"), c("result")]
    : [c("id"), c("date"), c("pair"), c("direction"), c("expiry"), c("mode"), c("account"), c("status"), c("result"), c("tokens")];
  return (
    <Table head={head} empty={trades.length === 0 ? <EmptyState text={t("dash.history.empty")} /> : undefined}>
      {trades.map((tr) => {
        const statusTone = tr.status === "WON" ? "green" : tr.status === "LOST" ? "red" : tr.status === "OPEN" ? "blue" : "gray";
        const dir = (
          <span className={cn("inline-flex items-center gap-0.5 font-semibold", tr.direction === "UP" ? "text-profit" : "text-loss")}>
            {tr.direction === "UP" ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
            {tr.direction === "UP" ? t("common.up") : t("common.down")}
          </span>
        );
        const result =
          tr.result === null ? <span className="text-muted">—</span> : <span className={cn("font-mono font-semibold", tr.result > 0 ? "text-profit" : tr.result < 0 ? "text-loss" : "text-muted")}>{tr.result > 0 ? "+" : ""}{money(tr.result)}</span>;
        return compact ? (
          <tr key={tr.id}>
            <Td className="text-muted">{fmtDate(tr.openedAt)}</Td>
            <Td>{tr.pair}</Td>
            <Td>{dir}</Td>
            <Td><Badge tone={statusTone}>{t(`dash.history.statuses.${tr.status}`)}</Badge></Td>
            <Td>{result}</Td>
          </tr>
        ) : (
          <tr key={tr.id}>
            <Td className="font-mono text-xs text-muted">{tr.binodexTradeId ?? tr.id.slice(-8)}</Td>
            <Td className="text-muted">{fmtDate(tr.openedAt)}</Td>
            <Td>{tr.pair}</Td>
            <Td>{dir}</Td>
            <Td>{fmtExpiry(tr.expiry, t)}</Td>
            <Td><Badge tone="blue">{t(`dash.history.modes.${tr.mode}`)}</Badge></Td>
            <Td><Badge tone={tr.isDemo ? "yellow" : "red"}>{tr.isDemo ? t("dash.trading.demo") : t("dash.trading.real")}</Badge></Td>
            <Td><Badge tone={statusTone}>{t(`dash.history.statuses.${tr.status}`)}</Badge></Td>
            <Td>{result}</Td>
            <Td className="font-mono">{tr.tokensUsed}</Td>
          </tr>
        );
      })}
    </Table>
  );
}
