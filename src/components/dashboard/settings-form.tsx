"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, CardHeader, Field, Input, Select, Skeleton, Switch, useToast } from "@/components/ui";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { apiFetch } from "@/lib/utils";

interface S { username: string; language: string; accountType: "DEMO" | "REAL"; allowManagedTrading: boolean }

export function SettingsForm() {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const res = useFetch<S>("/api/settings");
  const [form, setForm] = useState<S | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (res.data) setForm(res.data);
  }, [res.data]);

  if (!form) return <Skeleton className="h-72" />;
  const nickValid = /^[\p{L}\p{N}_.\- ]{2,32}$/u.test(form.username.trim());

  async function save() {
    if (!form) return;
    setBusy(true);
    const r = await apiFetch("/api/settings", {
      method: "PUT",
      json: { username: form.username.trim(), language: form.language, allowManagedTrading: form.allowManagedTrading },
    });
    setBusy(false);
    if (!r.ok) return toast("error", errorText(t, r.code, r.message));
    toast("success", t("dash.settings.saved"));
    router.refresh();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title={t("dash.settings.profile")} />
        <div className="space-y-4 p-5">
          <Field label={t("dash.settings.nickname")} error={!nickValid ? t("errors.VALIDATION") : null}>
            <Input value={form.username} maxLength={32} onChange={(e) => setForm({ ...form, username: e.target.value })} aria-invalid={!nickValid} />
          </Field>
          <Field label={t("dash.settings.language")}>
            <Select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
              {LOCALES.map((l) => <option key={l} value={l}>{LOCALE_LABELS[l]}</option>)}
            </Select>
          </Field>
          <Field label={t("dash.settings.account")} hint={t("dash.settings.accountHint")}>
            <div className="text-sm font-semibold text-white">{form.accountType === "REAL" ? t("dash.trading.real") : t("dash.trading.demo")}</div>
          </Field>
        </div>
      </Card>
      <Card>
        <CardHeader title={t("dash.settings.managed")} />
        <div className="flex items-start justify-between gap-4 p-5">
          <p className="text-sm leading-relaxed text-muted">{t("dash.settings.managedText")}</p>
          <Switch checked={form.allowManagedTrading} onChange={(v) => setForm({ ...form, allowManagedTrading: v })} label={t("dash.settings.managed")} />
        </div>
      </Card>
      <div className="lg:col-span-2">
        <Button onClick={save} loading={busy} disabled={!nickValid}>{t("common.save")}</Button>
      </div>
    </div>
  );
}
