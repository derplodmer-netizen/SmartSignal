import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { Logo } from "./brand";

export async function SiteFooter() {
  const { t } = await getT();
  return (
    <footer className="mt-24 border-t border-white/[0.05] bg-ink-950/60">
      <div className="container grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-sm text-sm text-muted">{t("footer.tagline")}</p>
          <p className="max-w-md text-xs leading-relaxed text-muted/70">{t("footer.disclaimer")}</p>
        </div>
        <div>
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/70">{t("footer.platform")}</div>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link className="hover:text-white" href="/#modes">{t("nav.trading")}</Link></li>
            <li><a className="hover:text-white" href="/api/auth/login">{t("common.loginWithBinodex")}</a></li>
          </ul>
        </div>
        <div>
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/70">{t("footer.info")}</div>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link className="hover:text-white" href="/academy">{t("nav.academy")}</Link></li>
            <li><Link className="hover:text-white" href="/risks">{t("nav.risks")}</Link></li>
            <li><Link className="hover:text-white" href="/how-to-use">{t("nav.instructions")}</Link></li>
            <li><Link className="hover:text-white" href="/developer/login">{t("footer.developer")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/[0.04] py-5 text-center text-xs text-muted/60">
        © {new Date().getFullYear()} Smart Signal. {t("footer.rights")}
      </div>
    </footer>
  );
}
