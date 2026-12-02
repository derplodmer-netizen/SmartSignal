import { ArrowUpRight, BookOpen, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Hero } from "@/components/home/hero";
import { Marquee } from "@/components/home/marquee";
import { FaqSection, ModesSection, OfferSection, StepsSection, ToolsSection } from "@/components/home/sections";
import { Coin3D } from "@/components/home/objects3d";
import { Reveal } from "@/components/reveal";
import { getT } from "@/lib/i18n/server";
import { LESSON_KEYS } from "@/lib/academy";

export default async function HomePage() {
  const { t } = await getT();

  return (
    <>
      <Hero />
      <Marquee />
      <OfferSection />
      <StepsSection />
      <ModesSection />
      <ToolsSection />


      {/* Academy + risk */}
      <section className="container grid gap-6 py-12 lg:grid-cols-2">
        <Reveal>
          <div className="relative h-full overflow-hidden rounded-[32px] border border-white/10 bg-gradient-to-br from-navy-800 to-ink-900 p-8 sm:p-10">
            <div className="pointer-events-none absolute -right-6 -top-6 opacity-90"><Coin3D glyph="10" size={130} /></div>
            <BookOpen className="h-7 w-7 text-signal-300" />
            <h2 className="mt-5 font-display text-2xl font-extrabold sm:text-3xl">{t("home.academyTitle")}</h2>
            <p className="mt-4 max-w-md text-white/70">{t("home.academyText")}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {LESSON_KEYS.slice(0, 6).map((k) => (
                <span key={k} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-white/80">{t(`academy.lessons.${k}.title`)}</span>
              ))}
            </div>
            <Link href="/academy" className="mt-8 inline-flex items-center gap-2 font-semibold text-signal-300 hover:text-white">{t("home.academyCta")} <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div className="h-full rounded-[32px] border border-amber-400/25 bg-gradient-to-br from-amber-400/[0.08] to-transparent p-8 sm:p-10">
            <ShieldAlert className="h-7 w-7 text-amber-300" />
            <h2 className="mt-5 font-display text-2xl font-extrabold sm:text-3xl">{t("home.riskTitle")}</h2>
            <p className="mt-4 max-w-md text-amber-50/80">{t("home.riskText")}</p>
            <Link href="/risks" className="mt-8 inline-flex items-center gap-2 font-semibold text-amber-300 hover:text-white">{t("home.riskCta")} <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </Reveal>
      </section>

      <FaqSection />

      {/* Final call to action */}
      <section className="container py-16">
        <Reveal>
          <div className="relative overflow-hidden rounded-[40px] border border-signal-300/30 bg-gradient-to-b from-signal-600 to-navy-900 px-6 py-16 text-center sm:py-20">
            <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
            <div className="pointer-events-none absolute -left-8 bottom-4 hidden animate-float sm:block"><Coin3D glyph="$" size={120} /></div>
            <div className="pointer-events-none absolute -right-6 top-6 hidden animate-float-slow sm:block"><Coin3D glyph="₿" size={100} /></div>
            <h2 className="h-display relative text-[clamp(2rem,5vw,3.8rem)]">{t("home.ctaTitle")}</h2>
            <p className="relative mx-auto mt-5 max-w-lg text-lg text-white/80">{t("home.ctaText")}</p>
            <a href="/api/auth/login" className="btn-shine relative mt-9 inline-flex h-14 items-center rounded-full bg-white px-9 font-bold text-signal-700 shadow-glow-lg transition hover:bg-signal-50">
              {t("common.loginWithBinodex")}
            </a>
          </div>
        </Reveal>
      </section>

      <Marquee />
    </>
  );
}
