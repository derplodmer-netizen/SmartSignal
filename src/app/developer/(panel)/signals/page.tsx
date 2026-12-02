"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, Select, Table, Td, Textarea, useToast } from "@/components/ui";
import { PageTitle } from "@/components/dashboard/widgets";
import type { PairInfo } from "@/components/dashboard/terminal";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch, fmtExpiry } from "@/lib/utils";

interface Sig {
  id: string; assetId: number | null; pair: string; direction: "UP" | "DOWN"; expiry: number; comment: string | null;
  status: string; result: string | null; audience: string; source: "MANUAL" | "AUTO"; entryPrice: string | null; exitPrice: string | null; groupId: string | null; startAt: string | null; publishedAt: string | null; createdAt: string;
  group: { name: string } | null; _count: { trades: number };
}
interface Group { id: string; name: string; _count: { members: number } }

const empty = { assetId: 0, pair: "", direction: "UP" as "UP" | "DOWN", expiry: 60, comment: "", startAt: "", audience: "ACTIVE_ONLY", groupId: "" };

export default function DevSignals() {
  const { t, fmtDate } = useI18n();
  const toast = useToast();
  const list = useFetch<{ signals: Sig[] }>("/api/developer/signals");
  const groups = useFetch<{ groups: Group[] }>("/api/developer/groups");
  const pairsRes = useFetch<{ pairs: PairInfo[] }>("/api/market/pairs");
  const pairs = useMemo(() => pairsRes.data?.pairs ?? [], [pairsRes.data]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [groupForm, setGroupForm] = useState({ name: "", ids: "" });

  const pair = pairs.find((p) => p.id === form.assetId);
  useEffect(() => {
    if (open && !form.assetId && pairs.length) setForm((f) => ({ ...f, assetId: pairs[0].id, pair: pairs[0].symbol }));
  }, [open, pairs, form.assetId]);

  function startCreate() {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  }
  function startEdit(s: Sig) {
    setEditing(s.id);
    setForm({ assetId: s.assetId ?? 0, pair: s.pair, direction: s.direction, expiry: s.expiry, comment: s.comment ?? "", startAt: s.startAt ? s.startAt.slice(0, 16) : "", audience: s.audience, groupId: s.groupId ?? "" });
    setOpen(true);
  }

  const payload = () => ({
    assetId: form.assetId || undefined,
    pair: form.pair,
    direction: form.direction,
    expiry: form.expiry,
    comment: form.comment || undefined,
    startAt: form.startAt ? new Date(form.startAt).toISOString() : undefined,
    audience: form.audience,
    groupId: form.audience === "GROUP" ? form.groupId : undefined,
  });
  const valid = form.pair.length >= 2 && form.expiry >= 15 && (form.audience !== "GROUP" || form.groupId);

  async function save() {
    setBusy(true);
    const res = editing
      ? await apiFetch(`/api/developer/signals/${editing}`, { method: "POST", json: { action: "update", data: payload() } })
      : await apiFetch("/api/developer/signals", { method: "POST", json: payload() });
    setBusy(false);
    if (!res.ok) return toast("error", errorText(t, res.code, res.message));
    toast("success", t("common.saved"));
    setOpen(false);
    list.reload();
  }

  async function act(id: string, body: Record<string, unknown>) {
    const res = await apiFetch(`/api/developer/signals/${id}`, { method: "POST", json: body });
    if (!res.ok) return toast("error", errorText(t, res.code, res.message));
    list.reload();
  }

  async function saveGroup() {
    const ids = groupForm.ids.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
    const res = await apiFetch("/api/developer/groups", { method: "POST", json: { name: groupForm.name.trim(), userIds: ids } });
    if (!res.ok) return toast("error", errorText(t, res.code, res.message));
    toast("success", t("common.saved"));
    setGroupForm({ name: "", ids: "" });
    groups.reload();
  }

  const tone = (s: string) => (s === "ACTIVE" ? "green" : s === "PENDING" ? "yellow" : s === "CANCELLED" ? "gray" : s === "DRAFT" ? "gray" : "blue");

  return (
    <div className="space-y-5">
      <PageTitle title={t("dev.menu.signals")} action={<Button onClick={startCreate}>{t("dev.signals.create")}</Button>} />
      <Card>
        <Table
          head={[t("dash.signals.pair"), t("dash.signals.direction"), t("dash.signals.expiry"), t("dash.signals.status"), t("dev.signals.audience"), t("dash.signals.start"), t("dev.signals.trades"), ""]}
          empty={list.data && list.data.signals.length === 0 ? <EmptyState text={t("dash.signals.empty")} /> : undefined}
        >
          {(list.data?.signals ?? []).map((s) => (
            <tr key={s.id}>
              <Td className="font-medium">
                <span className="flex items-center gap-1.5">
                  {s.pair}
                  {s.source === "AUTO" && <Badge tone="blue">{t("dash.signals.sourceAuto")}</Badge>}
                </span>
                {s.entryPrice && <span className="block font-mono text-[10px] text-muted">{s.entryPrice}{s.exitPrice ? ` → ${s.exitPrice}` : ""}</span>}
              </Td>
              <Td><span className={s.direction === "UP" ? "text-signal" : "text-loss"}>{s.direction === "UP" ? t("common.up") : t("common.down")}</span></Td>
              <Td>{fmtExpiry(s.expiry, t)}</Td>
              <Td><Badge tone={tone(s.status)}>{t(`dash.signals.statuses.${s.status}`)}</Badge>{s.result && <Badge className="ml-1" tone={s.result === "WIN" ? "green" : s.result === "LOSS" ? "red" : "gray"}>{t(`dash.signals.results.${s.result}`)}</Badge>}</Td>
              <Td className="text-muted">{t(`dev.signals.audiences.${s.audience}`)}{s.group ? ` · ${s.group.name}` : ""}</Td>
              <Td className="text-muted">{s.startAt ? fmtDate(s.startAt) : "—"}</Td>
              <Td className="font-mono">{s._count.trades}</Td>
              <Td>
                <div className="flex gap-1.5">
                  {s.status === "DRAFT" && <Button size="sm" variant="ghost" onClick={() => startEdit(s)}>{t("dev.signals.edit")}</Button>}
                  {s.status === "DRAFT" && <Button size="sm" onClick={() => act(s.id, { action: "publish" })}>{t("dev.signals.publish")}</Button>}
                  {["DRAFT", "PENDING", "ACTIVE"].includes(s.status) && <Button size="sm" variant="ghost" onClick={() => act(s.id, { action: "cancel" })}>{t("dev.signals.cancel")}</Button>}
                  {s.status === "COMPLETED" && (
                    <Select className="h-8 w-28 text-xs" value={s.result ?? ""} onChange={(e) => e.target.value && act(s.id, { action: "result", result: e.target.value })}>
                      <option value="">{t("dev.signals.setResult")}</option>
                      <option value="WIN">{t("dash.signals.results.WIN")}</option>
                      <option value="LOSS">{t("dash.signals.results.LOSS")}</option>
                      <option value="DRAW">{t("dash.signals.results.DRAW")}</option>
                    </Select>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card>
        <CardHeader title={t("dev.signals.groups")} />
        <div className="grid gap-5 p-5 lg:grid-cols-2">
          <div className="space-y-3">
            <Field label={t("dev.signals.groupName")}><Input value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} /></Field>
            <Field label={t("dev.signals.groupUsers")}><Textarea value={groupForm.ids} onChange={(e) => setGroupForm({ ...groupForm, ids: e.target.value })} /></Field>
            <Button variant="secondary" disabled={groupForm.name.trim().length < 2} onClick={saveGroup}>{t("dev.signals.saveGroup")}</Button>
          </div>
          <ul className="space-y-2">
            {(groups.data?.groups ?? []).map((g) => (
              <li key={g.id} className="flex items-center justify-between rounded-xl border border-white/5 px-4 py-2.5 text-sm"><span>{g.name}</span><Badge>{g._count.members}</Badge></li>
            ))}
          </ul>
        </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t("dev.signals.edit") : t("dev.signals.create")}
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button disabled={!valid} loading={busy} onClick={save}>{t("common.save")}</Button></>}
      >
        <div className="space-y-4">
          <Field label={t("dash.signals.pair")}>
            <Select value={form.assetId || ""} onChange={(e) => { const p = pairs.find((x) => x.id === Number(e.target.value)); setForm({ ...form, assetId: p?.id ?? 0, pair: p?.symbol ?? "" }); }}>
              {pairs.map((p) => <option key={p.id} value={p.id}>{p.symbol}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("dash.signals.direction")}>
              <Select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as "UP" | "DOWN" })}>
                <option value="UP">{t("common.up")}</option>
                <option value="DOWN">{t("common.down")}</option>
              </Select>
            </Field>
            <Field label={t("dash.signals.expiry")}>
              <Select value={form.expiry} onChange={(e) => setForm({ ...form, expiry: Number(e.target.value) })}>
                {(pair?.durations ?? [15, 30, 60, 120, 180, 300, 900]).map((d) => <option key={d} value={d}>{fmtExpiry(d, t)}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={t("dev.signals.startAt")}><Input type="datetime-local" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} /></Field>
          <Field label={t("dev.signals.audience")}>
            <Select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
              {["ALL", "ACTIVE_ONLY", "GROUP"].map((a) => <option key={a} value={a}>{t(`dev.signals.audiences.${a}`)}</option>)}
            </Select>
          </Field>
          {form.audience === "GROUP" && (
            <Field label={t("dev.signals.group")}>
              <Select value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
                <option value="">—</option>
                {(groups.data?.groups ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label={t("dev.signals.comment")}><Textarea maxLength={500} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  );
}
