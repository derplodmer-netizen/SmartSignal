"use client";

import { useEffect, useState } from "react";
import { Button, Field, Input, Modal, Select, Textarea, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { errorText } from "@/lib/hooks";
import { apiFetch, newId } from "@/lib/utils";

/** Token add/remove: choose operation → amount → reason → confirmation → server transaction. */
export function TokenModal({ user, onClose, onDone }: { user: { id: string; username: string; tokenBalance: number } | null; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [op, setOp] = useState<"ADMIN_ADD" | "ADMIN_REMOVE">("ADMIN_ADD");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [opId, setOpId] = useState(newId());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setOp("ADMIN_ADD"); setAmount(""); setReason(""); setStep("form"); setOpId(newId());
    }
  }, [user]);

  const n = Number(amount);
  const amountOk = Number.isInteger(n) && n > 0 && n <= 10_000_000 && (op === "ADMIN_ADD" || n <= (user?.tokenBalance ?? 0));
  const reasonOk = reason.trim().length >= 3;

  async function submit() {
    if (!user) return;
    setBusy(true);
    const res = await apiFetch<{ applied: boolean; balanceBefore?: number; balanceAfter?: number }>(`/api/developer/users/${user.id}/tokens`, {
      method: "POST",
      json: { operation: op, amount: n, reason: reason.trim(), operationId: opId },
    });
    setBusy(false);
    if (!res.ok) return toast("error", errorText(t, res.code === "INSUFFICIENT_TOKENS" ? "INSUFFICIENT_TOKENS_ADMIN" : res.code, res.message));
    if (res.data.applied) toast("success", t("dev.tokens.done", { before: res.data.balanceBefore ?? 0, after: res.data.balanceAfter ?? 0 }));
    onDone();
    onClose();
  }

  return (
    <Modal
      open={Boolean(user)}
      onClose={onClose}
      title={t("dev.tokens.title")}
      footer={
        step === "form" ? (
          <>
            <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
            <Button disabled={!amountOk || !reasonOk} onClick={() => setStep("confirm")}>{t("common.next")}</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => setStep("form")}>{t("common.back")}</Button>
            <Button variant={op === "ADMIN_REMOVE" ? "danger" : "primary"} loading={busy} onClick={submit}>{t("common.confirm")}</Button>
          </>
        )
      }
    >
      {step === "form" ? (
        <div className="space-y-4">
          <div className="text-sm text-muted">{user?.username} · <span className="font-mono text-white">{user?.tokenBalance}</span> {t("common.tokens")}</div>
          <Field label="">
            <Select value={op} onChange={(e) => setOp(e.target.value as typeof op)}>
              <option value="ADMIN_ADD">{t("dev.tokens.add")}</option>
              <option value="ADMIN_REMOVE">{t("dev.tokens.remove")}</option>
            </Select>
          </Field>
          <Field label={t("dev.tokens.amount")} error={amount && !amountOk ? t("errors.VALIDATION") : null}>
            <Input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={Boolean(amount) && !amountOk} />
          </Field>
          <Field label={t("dev.tokens.reason")} error={reason && !reasonOk ? t("common.required") : null}>
            <Textarea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      ) : (
        <p className="text-sm text-white/90">
          {t("dev.tokens.confirmText", { op: op === "ADMIN_ADD" ? t("dev.tokens.add") : t("dev.tokens.remove"), amount: n, user: user?.username ?? "", reason: reason.trim() })}
        </p>
      )}
    </Modal>
  );
}

const ACTIONS = ["GRANT", "RESTORE", "SUSPEND", "BLOCK", "BLOCK_AUTO", "UNBLOCK_AUTO", "ALLOW_SIGNALS", "DENY_SIGNALS", "RECHECK", "MAKE_BLOGGER", "REMOVE_BLOGGER"] as const;

/** Access management with mandatory reason (audited). */
export function AccessModal({ user, onClose, onDone }: { user: { id: string; username: string } | null; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [action, setAction] = useState<(typeof ACTIONS)[number]>("GRANT");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) { setAction("GRANT"); setReason(""); } }, [user]);
  const ok = reason.trim().length >= 3;

  async function submit() {
    if (!user) return;
    setBusy(true);
    const res = await apiFetch<{ summary: string }>(`/api/developer/users/${user.id}/access`, { method: "POST", json: { action, reason: reason.trim() } });
    setBusy(false);
    if (!res.ok) return toast("error", errorText(t, res.code, res.message));
    toast("success", res.data.summary);
    onDone();
    onClose();
  }

  return (
    <Modal
      open={Boolean(user)}
      onClose={onClose}
      title={`${t("dev.access.title")} · ${user?.username ?? ""}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button variant={action === "BLOCK" || action === "SUSPEND" ? "danger" : "primary"} disabled={!ok} loading={busy} onClick={submit}>{t("common.confirm")}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select value={action} onChange={(e) => setAction(e.target.value as typeof action)}>
          {ACTIONS.map((a) => <option key={a} value={a}>{t(`dev.access.${a}`)}</option>)}
        </Select>
        <Field label={t("dev.access.reason")} error={reason && !ok ? t("common.required") : null}>
          <Textarea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
