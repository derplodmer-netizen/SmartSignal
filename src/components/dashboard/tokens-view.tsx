"use client";

import { Coins, Info } from "lucide-react";
import { useState } from "react";
import { Badge, Card, CardHeader, EmptyState, Skeleton, Table, Td } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { useFetch } from "@/lib/hooks";
import { cn } from "@/lib/utils";

interface TokensData {
  balance: number;
  rates: { tokensPerUsd: number | null; minDepositUsd: number | null; tokensPerTrade: number; minTokenBalanceForTrade: number };
  transactions: Array<{ id: string; type: string; amount: number; balanceBefore: number; balanceAfter: number; description: string; createdAt: string }>;
}

export function TokensView() {
  const { t, fmtDate } = useI18n();
  const [type, setType] = useState<"all" | "credit" | "debit">("all");
  const res = useFetch<TokensData>(`/api/tokens?type=${type}`, [type]);
  const c = (k: string) => t(`dash.tokens.cols.${k}`);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card className="relative overflow-hidden p-6">
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-profit/10 blur-2xl" />
          <div className="flex items-center gap-2 text-sm text-muted"><Coins className="h-4 w-4 text-profit" />{t("dash.tokens.balance")}</div>
          <div className="mt-2 font-mono text-4xl font-bold tabular-nums">{res.data ? res.data.balance : "…"}</div>
          {res.data && (
            <div className="mt-4 space-y-1 text-xs text-muted">
              <div>{res.data.rates.tokensPerUsd ? t("dash.tokens.rate", { rate: res.data.rates.tokensPerUsd }) : t("dash.tokens.rateNotSet")}</div>
              <div>{t("dash.tokens.perTrade", { n: res.data.rates.tokensPerTrade })}</div>
              <div>{t("dash.tokens.minBalance", { n: res.data.rates.minTokenBalanceForTrade })}</div>
            </div>
          )}
        </Card>
        <Card className="flex gap-3 p-6 text-sm leading-relaxed text-muted">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
          <p>{t("dash.tokens.notMoney")}</p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={t("dash.tokens.history")}
          action={
            <div className="flex gap-1">
              {(["all", "credit", "debit"] as const).map((f) => (
                <button key={f} onClick={() => setType(f)} className={cn("rounded-lg px-2.5 py-1 text-xs", type === f ? "bg-profit/10 font-semibold text-profit" : "text-muted hover:text-white")}>
                  {t(`dash.tokens.filters.${f}`)}
                </button>
              ))}
            </div>
          }
        />
        {!res.data ? (
          <div className="p-5"><Skeleton className="h-32" /></div>
        ) : (
          <Table head={[c("date"), c("type"), c("amount"), c("before"), c("after"), c("reason")]} empty={res.data.transactions.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}>
            {res.data.transactions.map((x) => (
              <tr key={x.id}>
                <Td className="text-muted">{fmtDate(x.createdAt)}</Td>
                <Td><Badge tone={x.amount > 0 ? "green" : "red"}>{t(`dash.tokens.types.${x.type}`)}</Badge></Td>
                <Td className={cn("font-mono font-semibold", x.amount > 0 ? "text-profit" : "text-loss")}>{x.amount > 0 ? "+" : ""}{x.amount}</Td>
                <Td className="font-mono text-muted">{x.balanceBefore}</Td>
                <Td className="font-mono">{x.balanceAfter}</Td>
                <Td className="max-w-[320px] truncate text-muted">{x.description}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
