import { Activity, AlertTriangle, Bot, Coins } from "lucide-react";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Risk Disclosure" };

export default async function RisksPage() {
  const { t } = await getT();
  return (
    <div className="container max-w-3xl py-14">
      <h1 className="h-display text-3xl sm:text-5xl">{t("risks.title")}</h1>
      <p className="mt-3 text-muted">{t("risks.intro")}</p>

      <section className="mt-8 rounded-3xl border border-amber-400/25 bg-amber-400/[0.05] p-6">
        <ul className="space-y-3">
          {["i1", "i2", "i3", "i4", "i5", "i6", "i7"].map((k) => (
            <li key={k} className="flex gap-3 text-amber-50/90">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <span>{t(`risks.items.${k}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-3xl border border-white/[0.07] bg-ink-850/60 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Bot className="h-5 w-5 text-signal" />{t("risks.autoTitle")}</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
          {["a1", "a2", "a3", "a4"].map((k) => <li key={k}>{t(`risks.autoItems.${k}`)}</li>)}
        </ul>
      </section>

      <section id="demo-feed" className="mt-6 scroll-mt-24 rounded-3xl border border-white/[0.07] bg-ink-850/60 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Activity className="h-5 w-5 text-signal-300" />{t("risks.feedTitle")}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">{t("feed.banner")}</p>
      </section>

      <section className="mt-6 rounded-3xl border border-white/[0.07] bg-ink-850/60 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Coins className="h-5 w-5 text-signal" />{t("risks.tokensTitle")}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">{t("risks.tokensText")}</p>
      </section>
    </div>
  );
}
