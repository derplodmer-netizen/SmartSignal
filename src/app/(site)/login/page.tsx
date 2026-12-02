import { KeyRound, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { Logo } from "@/components/brand";

export const metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect("/dashboard");
  const { t } = await getT();
  const { error } = await searchParams;
  const known = ["state", "oauth", "oauth_400", "oauth_401", "not_configured", "rate_limited"];
  const errorKey = error ? (known.includes(error) ? error : "oauth") : null;

  return (
    <div className="container grid min-h-[70vh] place-items-center py-16">
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-ink-850/80 p-8 shadow-card">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">{t("login.title")}</h1>
        <p className="mt-2 text-sm text-muted">{t("login.subtitle")}</p>
        {errorKey && (
          <div role="alert" className="mt-5 rounded-xl border border-loss/25 bg-loss/[0.07] px-4 py-3 text-sm text-red-100">
            {t(`login.errors.${errorKey}`)}
          </div>
        )}
        <a href="/api/auth/login" className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-signal font-semibold text-white shadow-glow transition hover:bg-signal-400">
          <KeyRound className="h-4 w-4" /> {t("common.loginWithBinodex")}
        </a>
        <p className="mt-5 text-xs leading-relaxed text-muted">{t("login.note")}</p>
        <p className="mt-3 flex gap-2 text-xs leading-relaxed text-muted/80">
          <ShieldCheck className="h-4 w-4 shrink-0 text-signal" /> {t("login.secure")}
        </p>
      </div>
    </div>
  );
}
