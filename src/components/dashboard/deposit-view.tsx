"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Notice, Skeleton, Table, Td, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { paySdkLocale } from "@/lib/i18n/config";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch } from "@/lib/utils";

const PayPanel = dynamic(() => import("./pay-panel"), { ssr: false, loading: () => <Skeleton className="h-12 w-48" /> });

type VerifyResult =
  | { status: "CREDITED"; tokens: number; amountUsd: number }
  | { status: "ALREADY_PROCESSED" }
  | { status: "PENDING"; paymentStatus: string }
  | { status: "REJECTED"; reason: string }
  | { status: "NOT_FOUND" };

export function DepositView({ rates, enabled }: { rates: { tokensPerUsd: number | null; minDepositUsd: number | null }; enabled: boolean }) {
  const { t, locale, fmtDate } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [state, setState] = useState<{ tone: "info" | "success" | "warn" | "error"; text: string } | null>(null);
  const [manualId, setManualId] = useState("");
  const [busy, setBusy] = useState(false);
  const payments = useFetch<{ payments: Array<{ id: string; binodexPaymentId: string; amountUsd: number; creditedTokens: number; status: string; createdAt: string }> }>("/api/payments/list");

  async function verify(paymentId: number) {
    setBusy(true);
    setState({ tone: "info", text: t("dash.deposit.verifying") });
    const res = await apiFetch<VerifyResult>("/api/payments/verify", { method: "POST", json: { paymentId } });
    setBusy(false);
    if (!res.ok) return setState({ tone: "error", text: errorText(t, res.code, res.message) });
    const r = res.data;
    if (r.status === "CREDITED") {
      setState({ tone: "success", text: t("dash.deposit.credited", { tokens: r.tokens }) });
      toast("success", t("dash.deposit.credited", { tokens: r.tokens }));
      payments.reload();
      router.refresh();
    } else if (r.status === "PENDING") setState({ tone: "warn", text: t("dash.deposit.pending", { status: r.paymentStatus }) });
    else if (r.status === "ALREADY_PROCESSED") setState({ tone: "info", text: t("dash.deposit.already") });
    else if (r.status === "NOT_FOUND") setState({ tone: "error", text: t("dash.deposit.notFound") });
    else setState({ tone: "error", text: t(`dash.deposit.rejected.${r.reason}`) });
  }

  const idValid = /^\d{1,15}$/.test(manualId);
  const c = (k: string) => t(`dash.deposit.cols.${k}`);

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <p className="flex gap-2 text-sm leading-relaxed text-muted"><ShieldCheck className="h-5 w-5 shrink-0 text-signal" />{t("dash.deposit.text")}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Badge tone={rates.tokensPerUsd ? "green" : "yellow"}>{rates.tokensPerUsd ? t("dash.tokens.rate", { rate: rates.tokensPerUsd }) : t("dash.tokens.rateNotSet")}</Badge>
          {rates.minDepositUsd ? <Badge>{t("dash.deposit.min", { n: rates.minDepositUsd })}</Badge> : null}
        </div>
        <div className="mt-6">
          {enabled ? <PayPanel locale={paySdkLocale(locale)} label={t("dash.deposit.open")} onCredited={verify} /> : <Notice tone="warn">{t("dash.tradingStatus.reauthText")}</Notice>}
        </div>
        {state && <div className="mt-5"><Notice tone={state.tone}>{state.text}</Notice></div>}
      </Card>

      <Card>
        <CardHeader title={t("dash.deposit.manualTitle")} subtitle={t("dash.deposit.manualHint")} />
        <form
          className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (idValid) verify(Number(manualId));
          }}
        >
          <div className="flex-1">
            <Field label={t("dash.deposit.paymentId")} error={manualId && !idValid ? t("errors.VALIDATION") : null}>
              <Input inputMode="numeric" value={manualId} onChange={(e) => setManualId(e.target.value.trim())} aria-invalid={Boolean(manualId) && !idValid} />
            </Field>
          </div>
          <Button type="submit" disabled={!idValid} loading={busy}>{t("dash.deposit.check")}</Button>
        </form>
      </Card>

      <Card>
        <CardHeader title={t("dash.deposit.payments")} />
        {!payments.data ? (
          <div className="p-5"><Skeleton className="h-24" /></div>
        ) : (
          <Table head={[c("date"), c("id"), c("usd"), c("tokens"), c("status")]} empty={payments.data.payments.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}>
            {payments.data.payments.map((p) => (
              <tr key={p.id}>
                <Td className="text-muted">{fmtDate(p.createdAt)}</Td>
                <Td className="font-mono">{p.binodexPaymentId}</Td>
                <Td className="font-mono">${p.amountUsd.toFixed(2)}</Td>
                <Td className="font-mono text-profit">+{p.creditedTokens}</Td>
                <Td><Badge tone={p.status === "completed" ? "green" : "yellow"}>{p.status}</Badge></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
