"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Button, Card, CardHeader, Field, Input, Select, Skeleton, Switch, useToast } from "@/components/ui";
import { PageTitle } from "@/components/dashboard/widgets";
import { useI18n } from "@/lib/i18n/client";
import { errorText, useFetch } from "@/lib/hooks";
import { LESSON_KEYS } from "@/lib/academy";
import { apiFetch } from "@/lib/utils";

interface SettingsRes {
  settings: {
    tokensPerUsd: number | null; minDepositUsd: number | null; minTokenBalanceForTrade: number; tokensPerTrade: number; tradingAccessActivated: boolean; demoRequiresDeposit: boolean;
    demoFeed: { enabled: boolean; intervalSec: number; winRate: number; payoutPct: number; pairs: string[] };
    notifications: { missedEnabled: boolean; inactivityHours: number; missedAmountMin: number; missedAmountMax: number; depositEnabled: boolean; depositReminderHours: number };
    autoSignals: { enabled: boolean; mode: "EVERY_MINUTE" | "CROSS"; minStrength: number; pairs: string[]; maxPairs: number; expirySec: number; cooldownMin: number; maxPerHour: number; audience: "ALL" | "ACTIVE_ONLY" };
  };
  integration: { brokerConfigured: boolean; partnerApiConfigured: boolean; refCodeConfigured: boolean; demoMode: boolean; wsUrl: string; apiUrl: string };
}

export default function DevSettings() {
  const { t } = useI18n();
  const toast = useToast();
  const res = useFetch<SettingsRes>("/api/developer/settings");
  const videos = useFetch<{ videos: Array<{ id: string; lessonKey: string; title: string; youtubeUrl: string }> }>("/api/developer/academy");
  const [f, setF] = useState<Record<string, string>>({});
  const [feed, setFeed] = useState<SettingsRes["settings"]["demoFeed"] | null>(null);
  const [auto, setAuto] = useState<SettingsRes["settings"]["autoSignals"] | null>(null);
  const [notif, setNotif] = useState<SettingsRes["settings"]["notifications"] | null>(null);
  const [trading, setTrading] = useState(false);
  const [demoLock, setDemoLock] = useState(true);
  const [video, setVideo] = useState({ lessonKey: LESSON_KEYS[0] as string, title: "", youtubeUrl: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!res.data) return;
    const s = res.data.settings;
    setF({
      tokensPerUsd: s.tokensPerUsd?.toString() ?? "",
      minDepositUsd: s.minDepositUsd?.toString() ?? "",
      minTokenBalanceForTrade: String(s.minTokenBalanceForTrade),
      tokensPerTrade: String(s.tokensPerTrade),
    });
    setFeed(s.demoFeed);
    setAuto(s.autoSignals);
    setNotif(s.notifications);
    setTrading(s.tradingAccessActivated);
    setDemoLock(s.demoRequiresDeposit);
  }, [res.data]);

  if (!res.data || !feed || !auto || !notif) return <Skeleton className="h-96" />;
  const s = (k: string) => t(`dev.settings.${k}`);
  const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));

  async function save() {
    if (!feed || !auto || !notif) return;
    setBusy(true);
    const r = await apiFetch("/api/developer/settings", {
      method: "PUT",
      json: {
        tokensPerUsd: numOrNull(f.tokensPerUsd),
        minDepositUsd: numOrNull(f.minDepositUsd),
        minTokenBalanceForTrade: Math.round(Number(f.minTokenBalanceForTrade) || 0),
        tokensPerTrade: Math.round(Number(f.tokensPerTrade) || 0),
        tradingAccessActivated: trading,
        demoRequiresDeposit: demoLock,
        autoSignals: auto,
        notifications: notif,
        demoFeed: { ...feed, winRate: Math.min(0.80, Math.max(0.35, feed.winRate)), payoutPct: Math.min(92, Math.max(50, Math.round(feed.payoutPct))) },
      },
    });
    setBusy(false);
    if (!r.ok) return toast("error", errorText(t, r.code, r.message));
    toast("success", t("common.saved"));
    res.reload();
  }

  async function addVideo() {
    const r = await apiFetch("/api/developer/academy", { method: "POST", json: { ...video, sortOrder: 0 } });
    if (!r.ok) return toast("error", errorText(t, r.code, r.message));
    setVideo({ ...video, title: "", youtubeUrl: "" });
    videos.reload();
  }
  async function delVideo(id: string) {
    const r = await apiFetch(`/api/developer/academy?id=${id}`, { method: "DELETE" });
    if (r.ok) videos.reload();
  }

  const integ = res.data.integration;
  const flag = (ok: boolean) => <Badge tone={ok ? "green" : "red"}>{ok ? s("configured") : s("missing")}</Badge>;

  return (
    <div className="space-y-5">
      <PageTitle title={t("dev.menu.settings")} action={<Button loading={busy} onClick={save}>{t("common.save")}</Button>} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={s("tokens")} subtitle={t("dash.tokens.notMoney")} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label={s("tokensPerUsd")}><Input inputMode="decimal" value={f.tokensPerUsd} onChange={(e) => setF({ ...f, tokensPerUsd: e.target.value })} /></Field>
            <Field label={s("minDepositUsd")}><Input inputMode="decimal" value={f.minDepositUsd} onChange={(e) => setF({ ...f, minDepositUsd: e.target.value })} /></Field>
            <Field label={s("minBalance")}><Input inputMode="numeric" value={f.minTokenBalanceForTrade} onChange={(e) => setF({ ...f, minTokenBalanceForTrade: e.target.value })} /></Field>
            <Field label={s("tokensPerTrade")}><Input inputMode="numeric" value={f.tokensPerTrade} onChange={(e) => setF({ ...f, tokensPerTrade: e.target.value })} /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title={s("trading")} />
          <div className="flex items-start justify-between gap-4 p-5">
            <div>
              <div className="text-sm text-white">{s("tradingActivated")}</div>
              <div className="mt-1 text-xs text-muted">{s("tradingHint")}</div>
            </div>
            <Switch checked={trading} onChange={setTrading} label={s("tradingActivated")} />
          </div>
          <div className="flex items-start justify-between gap-4 border-t border-white/5 p-5">
            <div>
              <div className="text-sm text-white">{s("demoRequiresDeposit")}</div>
              <div className="mt-1 text-xs text-muted">{s("demoRequiresDepositHint")}</div>
            </div>
            <Switch checked={demoLock} onChange={setDemoLock} label={s("demoRequiresDeposit")} />
          </div>
          <div className="border-t border-white/5 p-5">
            <div className="mb-3 text-sm font-semibold">{s("integration")}</div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Broker API (client id/secret/redirect)</dt><dd>{flag(integ.brokerConfigured)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Partner API key</dt><dd>{flag(integ.partnerApiConfigured)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">BINODEX_REF_CODE</dt><dd>{flag(integ.refCodeConfigured)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">DEMO_MODE</dt><dd><Badge tone={integ.demoMode ? "yellow" : "gray"}>{integ.demoMode ? "ON" : "OFF"}</Badge></dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">API</dt><dd className="truncate font-mono text-xs">{integ.apiUrl}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">WebSocket</dt><dd className="truncate font-mono text-xs">{integ.wsUrl}</dd></div>
            </dl>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title={s("autoSignals")} subtitle={s("autoSignalsHint")} />
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm">{s("autoEnabled")}</span>
              <Switch checked={auto.enabled} onChange={(v) => setAuto({ ...auto, enabled: v })} label={s("autoEnabled")} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={s("autoMode")}>
                <Select value={auto.mode} onChange={(e) => setAuto({ ...auto, mode: e.target.value as "EVERY_MINUTE" | "CROSS" })}>
                  <option value="EVERY_MINUTE">{s("autoModeEveryMinute")}</option>
                  <option value="CROSS">{s("autoModeCross")}</option>
                </Select>
              </Field>
              {auto.mode === "EVERY_MINUTE" && (
                <Field label={s("autoMinStrength")} hint={s("autoMinStrengthHint")}>
                  <Input type="number" min={50} max={95} value={auto.minStrength} onChange={(e) => setAuto({ ...auto, minStrength: Number(e.target.value) })} />
                </Field>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Field label={s("autoExpiry")}>
                <Select value={auto.expirySec} onChange={(e) => setAuto({ ...auto, expirySec: Number(e.target.value) })}>
                  {[60, 120, 180, 300, 600, 900].map((v) => <option key={v} value={v}>{v / 60} min</option>)}
                </Select>
              </Field>
              <Field label={s("autoCooldown")}><Input type="number" min={1} max={240} value={auto.cooldownMin} onChange={(e) => setAuto({ ...auto, cooldownMin: Number(e.target.value) })} /></Field>
              <Field label={s("autoMaxPerHour")}><Input type="number" min={1} max={60} value={auto.maxPerHour} onChange={(e) => setAuto({ ...auto, maxPerHour: Number(e.target.value) })} /></Field>
              <Field label={s("autoMaxPairs")}><Input type="number" min={1} max={30} value={auto.maxPairs} onChange={(e) => setAuto({ ...auto, maxPairs: Number(e.target.value) })} /></Field>
              <Field label={s("autoAudience")}>
                <Select value={auto.audience} onChange={(e) => setAuto({ ...auto, audience: e.target.value as "ALL" | "ACTIVE_ONLY" })}>
                  <option value="ACTIVE_ONLY">{t("dev.signals.audiences.ACTIVE_ONLY")}</option>
                  <option value="ALL">{t("dev.signals.audiences.ALL")}</option>
                </Select>
              </Field>
            </div>
            <Field label={s("autoPairs")} hint={s("autoPairsHint")}>
              <Input value={auto.pairs.join(", ")} onChange={(e) => setAuto({ ...auto, pairs: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="EUR/USD-OTC, BTC-OTC" />
            </Field>
          </div>
        </Card>
        <Card>
          <CardHeader title={s("notifTitle")} subtitle={s("notifHint")} />
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm">{s("notifMissed")}</span>
              <Switch checked={notif.missedEnabled} onChange={(v) => setNotif({ ...notif, missedEnabled: v })} label={s("notifMissed")} />
            </div>
            <Field label={s("notifInactivity")}>
              <Input type="number" min={1} max={720} value={notif.inactivityHours} onChange={(e) => setNotif({ ...notif, inactivityHours: Number(e.target.value) })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={s("notifAmountMin")}>
                <Input type="number" min={1} value={notif.missedAmountMin} onChange={(e) => setNotif({ ...notif, missedAmountMin: Number(e.target.value) })} />
              </Field>
              <Field label={s("notifAmountMax")}>
                <Input type="number" min={1} value={notif.missedAmountMax} onChange={(e) => setNotif({ ...notif, missedAmountMax: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm">{s("notifDeposit")}</span>
              <Switch checked={notif.depositEnabled} onChange={(v) => setNotif({ ...notif, depositEnabled: v })} label={s("notifDeposit")} />
            </div>
            <Field label={s("notifDepositEvery")}>
              <Input type="number" min={6} max={720} value={notif.depositReminderHours} onChange={(e) => setNotif({ ...notif, depositReminderHours: Number(e.target.value) })} />
            </Field>
          </div>
        </Card>
        <Card>
          <CardHeader title={s("demoFeed")} subtitle={t("feed.banner")} />
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between"><span className="text-sm">{s("feedEnabled")}</span><Switch checked={feed.enabled} onChange={(v) => setFeed({ ...feed, enabled: v })} /></div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={s("feedInterval")}><Input type="number" min={3} max={120} value={feed.intervalSec} onChange={(e) => setFeed({ ...feed, intervalSec: Number(e.target.value) })} /></Field>
              <Field label={s("feedWinRate")}><Input type="number" min={35} max={80} value={Math.round(feed.winRate * 100)} onChange={(e) => setFeed({ ...feed, winRate: Number(e.target.value) / 100 })} /></Field>
              <Field label={s("feedPayout")}><Input type="number" min={50} max={92} value={feed.payoutPct} onChange={(e) => setFeed({ ...feed, payoutPct: Number(e.target.value) })} /></Field>
            </div>
            <Field label={s("feedPairs")}><Input value={feed.pairs.join(", ")} onChange={(e) => setFeed({ ...feed, pairs: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title={s("academy")} />
          <div className="space-y-3 p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <Select value={video.lessonKey} onChange={(e) => setVideo({ ...video, lessonKey: e.target.value })}>
                {LESSON_KEYS.map((k) => <option key={k} value={k}>{t(`academy.lessons.${k}.title`)}</option>)}
              </Select>
              <Input placeholder={s("videoTitle")} value={video.title} onChange={(e) => setVideo({ ...video, title: e.target.value })} />
              <Input placeholder={s("youtube")} value={video.youtubeUrl} onChange={(e) => setVideo({ ...video, youtubeUrl: e.target.value })} />
            </div>
            <Button variant="secondary" disabled={video.title.length < 2 || !video.youtubeUrl} onClick={addVideo}>{s("addVideo")}</Button>
            <ul className="space-y-2 pt-2">
              {(videos.data?.videos ?? []).map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 px-3 py-2 text-sm">
                  <span className="truncate"><Badge>{t(`academy.lessons.${v.lessonKey}.title`)}</Badge> {v.title}</span>
                  <button onClick={() => delVideo(v.id)} className="text-muted hover:text-loss" aria-label="delete"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
    </div>
  );
}
