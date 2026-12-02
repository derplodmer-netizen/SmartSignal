"use client";

import { ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, CardHeader, Field, Input, Modal, Notice, Select, Table, Td, useToast } from "@/components/ui";
import { PageTitle } from "@/components/dashboard/widgets";
import { UsersTable } from "@/components/dev/users-table";
import type { PairInfo } from "@/components/dashboard/terminal";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch, fmtExpiry } from "@/lib/utils";

interface Prepared {
  batchId: string;
  pair: string;
  rows: Array<{ userId: string; binodexUserId: string; username: string; accountType: string; tokenBalance: number; eligible: boolean; reason: string | null }>;
  eligibleCount: number;
  skippedCount: number;
}

export default function DevTrading() {
  const { t } = useI18n();
  const toast = useToast();
  const pairsRes = useFetch<{ pairs: PairInfo[] }>("/api/market/pairs");
  const pairs = useMemo(() => pairsRes.data?.pairs ?? [], [pairsRes.data]);
  const [selected, setSelected] = useState<string[]>([]);
  const [assetId, setAssetId] = useState<number | null>(null);
  const [direction, setDirection] = useState<"UP" | "DOWN">("UP");
  const [expiry, setExpiry] = useState(60);
  const [amount, setAmount] = useState("1");
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Array<{ userId: string; status: string; code?: string }> | null>(null);

  useEffect(() => {
    if (assetId === null && pairs.length) setAssetId(pairs[0].id);
  }, [pairs, assetId]);
  const pair = pairs.find((p) => p.id === assetId);
  useEffect(() => {
    if (pair && !pair.durations.includes(expiry)) setExpiry(pair.durations[0] ?? 60);
  }, [pair, expiry]);
  useEffect(() => setPrepared(null), [selected, assetId, direction, expiry, amount]);

  const amountNum = Number(amount);
  const valid = selected.length > 0 && pair && amountNum > 0;
  const body = { userIds: selected, assetId, pair: pair?.symbol ?? "", direction, expiry, amount: amountNum };

  async function prepare() {
    setBusy(true);
    setResults(null);
    const res = await apiFetch<Prepared>("/api/developer/trading/prepare", { method: "POST", json: body });
    setBusy(false);
    if (!res.ok) return toast("error", errorText(t, res.code, res.message));
    setPrepared(res.data);
  }

  async function execute() {
    if (!prepared) return;
    setBusy(true);
    const eligible = prepared.rows.filter((r) => r.eligible).map((r) => r.userId);
    const res = await apiFetch<{ results: Array<{ userId: string; status: string; code?: string }> }>("/api/developer/trading/execute", {
      method: "POST",
      json: { ...body, userIds: eligible, batchId: prepared.batchId, confirm: true },
    });
    setBusy(false);
    setConfirm(false);
    if (!res.ok) return toast("error", errorText(t, res.code, res.message));
    setResults(res.data.results);
  }

  const nameOf = (id: string) => prepared?.rows.find((r) => r.userId === id)?.username ?? id;

  return (
    <div className="space-y-5">
      <PageTitle title={t("dev.trading.title")} />
      <Notice tone="warn" title={t("dev.menu.trading")}><span className="flex gap-2"><ShieldAlert className="h-4 w-4 shrink-0" />{t("dev.trading.note")}</span></Notice>

      <Card>
        <CardHeader title={t("dev.trading.selectUsers")} subtitle={t("dev.trading.selected", { n: selected.length })} />
        <div className="p-4"><UsersTable selectable selected={selected} onSelect={setSelected} /></div>
      </Card>

      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-5">
          <Field label={t("dash.trading.terminal.pair")}>
            <Select value={assetId ?? ""} onChange={(e) => setAssetId(Number(e.target.value))}>
              {pairs.map((p) => <option key={p.id} value={p.id}>{p.symbol}</option>)}
            </Select>
          </Field>
          <Field label={t("dash.signals.direction")}>
            <Select value={direction} onChange={(e) => setDirection(e.target.value as "UP" | "DOWN")}>
              <option value="UP">{t("common.up")}</option>
              <option value="DOWN">{t("common.down")}</option>
            </Select>
          </Field>
          <Field label={t("dash.trading.terminal.expiry")}>
            <Select value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>
              {(pair?.durations ?? [60]).map((d) => <option key={d} value={d}>{fmtExpiry(d, t)}</option>)}
            </Select>
          </Field>
          <Field label={t("dash.trading.terminal.amount")}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <div className="flex items-end"><Button className="w-full" disabled={!valid} loading={busy && !prepared} onClick={prepare}>{t("dev.trading.prepare")}</Button></div>
        </div>
      </Card>

      {prepared && (
        <Card>
          <CardHeader
            title={`${prepared.pair} · ${direction} · ${fmtExpiry(expiry, t)} · $${amountNum}`}
            subtitle={`${t("dev.trading.eligible", { n: prepared.eligibleCount })} · ${t("dev.trading.skipped", { n: prepared.skippedCount })}`}
            action={<Button variant="danger" disabled={prepared.eligibleCount === 0} onClick={() => setConfirm(true)}>{t("dev.trading.execute", { n: prepared.eligibleCount })}</Button>}
          />
          <Table head={[t("dev.users.cols.binodexId"), t("dev.users.cols.username"), t("dash.trading.account"), t("dev.users.cols.tokens"), "", t("dev.trading.reason")]}>
            {prepared.rows.map((r) => (
              <tr key={r.userId}>
                <Td className="font-mono">{r.binodexUserId}</Td>
                <Td>{r.username}</Td>
                <Td><Badge tone={r.accountType === "REAL" ? "red" : "yellow"}>{r.accountType}</Badge></Td>
                <Td className="font-mono">{r.tokenBalance}</Td>
                <Td>{r.eligible ? <Badge tone="green">OK</Badge> : <Badge tone="red">SKIP</Badge>}</Td>
                <Td className="text-muted">{r.reason ? errorText(t, r.reason) : "—"}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      {results && (
        <Card>
          <CardHeader title={t("dev.trading.results")} />
          <Table head={[t("dev.users.cols.username"), "Status", t("dev.trading.reason")]}>
            {results.map((r) => (
              <tr key={r.userId}>
                <Td>{nameOf(r.userId)}</Td>
                <Td><Badge tone={r.status === "SUCCEEDED" ? "green" : r.status === "DUPLICATE" ? "gray" : "red"}>{r.status}</Badge></Td>
                <Td className="text-muted">{r.code ? errorText(t, r.code) : "—"}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      <Modal
        open={confirm}
        onClose={() => !busy && setConfirm(false)}
        title={t("dev.trading.confirmTitle")}
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)} disabled={busy}>{t("common.cancel")}</Button><Button variant="danger" loading={busy} onClick={execute}>{t("common.confirm")}</Button></>}
      >
        <p className="text-sm text-red-100">
          {t("dev.trading.confirmText", { n: prepared?.eligibleCount ?? 0, pair: prepared?.pair ?? "", direction: direction === "UP" ? t("common.up") : t("common.down"), expiry: fmtExpiry(expiry, t), amount: amountNum })}
        </p>
      </Modal>
    </div>
  );
}
