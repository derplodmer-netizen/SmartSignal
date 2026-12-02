"use client";

import { Lock } from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/brand";
import { Button, Field, Input } from "@/components/ui";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useI18n } from "@/lib/i18n/client";
import { apiFetch } from "@/lib/utils";

export function DeveloperLoginForm() {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return setError(t("common.required"));
    setBusy(true);
    setError(null);
    const res = await apiFetch("/api/developer/login", { method: "POST", json: { password } });
    setBusy(false);
    if (res.ok) window.location.href = "/developer";
    else {
      const key = `dev.login.${res.code}`;
      const txt = t(key);
      // Unknown codes: show the code so the problem can be diagnosed.
      setError(txt === key ? `${t("errors.generic")} (${res.code}${res.status ? ` · ${res.status}` : ""})` : txt);
      setPassword("");
    }
  }

  return (
    <div className="app-bg grid min-h-screen place-items-center px-4">
      <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-white/[0.08] bg-ink-850/80 p-8 shadow-card">
        <Logo href="/" />
        <div className="mt-6 flex items-center gap-2 font-mono text-xs font-bold tracking-widest text-signal"><Lock className="h-4 w-4" />{t("dev.title")}</div>
        <h1 className="mt-2 text-xl font-bold">{t("dev.login.title")}</h1>
        <div className="mt-6">
          <Field label={t("dev.login.password")} error={error}>
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(error)} autoFocus />
          </Field>
        </div>
        <Button type="submit" className="mt-5 w-full" loading={busy}>{t("dev.login.submit")}</Button>
        <div className="my-6 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-white/10" />{t("dev.login.or")}<span className="h-px flex-1 bg-white/10" /></div>
        <a href="/api/auth/login?next=/developer" className="flex h-11 w-full items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/[0.06] text-sm font-semibold text-amber-200 transition hover:bg-amber-400/[0.12]">
          {t("dev.login.blogger")}
        </a>
        <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">{t("dev.login.bloggerHint")}</p>
      </form>
    </div>
  );
}
