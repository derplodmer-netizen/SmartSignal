"use client";

import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Bot, CheckCircle2, Hand, KeyRound, LineChart, Plus, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Candles3D, Coin3D, Radar3D, Shield3D } from "./objects3d";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const ease = [0.2, 0.7, 0.2, 1] as const;

function Heading({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.h2
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, ease }}
      className={cn("h-display text-center text-[clamp(2rem,4.6vw,3.6rem)]", className)}
    >
      {children}
    </motion.h2>
  );
}

/* ───────────── What we offer: tilt cards with a 3D object and a blue footer band ───────────── */
function TiltCard({ children, index }: { children: React.ReactNode; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 150, damping: 15 });
  const sry = useSpring(ry, { stiffness: 150, damping: 15 });
  const glareX = useTransform(sry, [-10, 10], ["0%", "100%"]);
  const glare = useTransform(glareX, (x) => `radial-gradient(400px circle at ${x} 30%, rgba(127,166,255,.18), transparent 60%)`);
  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, delay: index * 0.12, ease }}
      style={{ perspective: 1000 }}
    >
      <motion.div
        ref={ref}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          ry.set(((e.clientX - r.left) / r.width - 0.5) * 16);
          rx.set(-((e.clientY - r.top) / r.height - 0.5) * 12);
        }}
        onPointerLeave={() => { rx.set(0); ry.set(0); }}
        style={{ rotateX: srx, rotateY: sry, transformStyle: "preserve-3d" }}
        className="group relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-b from-ink-800 to-ink-900"
      >
        <motion.div
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: glare }}
        />
        {children}
      </motion.div>
    </motion.div>
  );
}

export function OfferSection() {
  const { t } = useI18n();
  const cards = [
    { k: "a1", art: <Coin3D glyph="ID" size={150} /> },
    { k: "a3", art: <Shield3D size={140} /> },
    { k: "a4", art: <Radar3D size={160} /> },
  ];
  return (
    <section className="container py-24">
      <Heading>{t("home.offerTitle")}</Heading>
      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {cards.map(({ k, art }, i) => (
          <TiltCard key={k} index={i}>
            <div className="grid h-60 place-items-center" style={{ transform: "translateZ(40px)" }}>
              <div className="transition-transform duration-500 group-hover:-translate-y-2 group-hover:scale-105">{art}</div>
            </div>
            <div className="bg-gradient-to-b from-signal-500 to-signal-600 px-6 pb-7 pt-5 text-center">
              <h3 className="font-display text-lg font-bold text-white">{t(`home.adv.${k}.title`)}</h3>
              <p className="mt-2 text-sm font-medium leading-relaxed text-white/85">{t(`home.adv.${k}.text`)}</p>
            </div>
          </TiltCard>
        ))}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {["a2", "a5", "a6"].map((k, i) => (
          <motion.div
            key={k}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 * i }}
            className="glass flex gap-3 rounded-2xl p-5"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-signal-300" />
            <div>
              <div className="font-semibold text-white">{t(`home.adv.${k}.title`)}</div>
              <div className="mt-1 text-sm text-white/65">{t(`home.adv.${k}.text`)}</div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ───────────── How it works: sticky laptop, the screen follows the active step ───────────── */
function LaptopScreen({ step }: { step: number }) {
  const { t } = useI18n();
  return (
    <div className="relative h-full w-full overflow-hidden bg-ink-950">
      <div className="flex items-center gap-1.5 border-b border-white/5 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-loss/70" />
        <span className="h-2 w-2 rounded-full bg-amber-400/70" />
        <span className="h-2 w-2 rounded-full bg-profit/70" />
        <span className="ml-2 font-display text-[10px] font-bold text-white/60">Smart Signal</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.45, ease }}
          className="grid h-[calc(100%-28px)] place-items-center p-5"
        >
          {step === 0 && (
            <div className="w-full max-w-[240px] rounded-2xl border border-white/10 bg-ink-850 p-5 text-center">
              <KeyRound className="mx-auto h-7 w-7 text-signal-300" />
              <div className="mt-3 font-display text-sm font-bold">{t("home.how.s1.title")}</div>
              <div className="btn-shine mt-4 rounded-full bg-gradient-to-b from-signal-400 to-signal-600 py-2 text-xs font-bold">{t("common.loginWithBinodex")}</div>
            </div>
          )}
          {step === 1 && (
            <div className="w-full max-w-[260px] space-y-2">
              {[t("home.how.s2.title"), "Partner API", "OAuth 2.0"].map((x, i) => (
                <motion.div key={x} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 * i }} className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-850 px-3 py-2.5 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-profit" />
                  {x}
                </motion.div>
              ))}
            </div>
          )}
          {step === 2 && (
            <div className="w-full max-w-[240px] rounded-2xl border border-white/10 bg-ink-850 p-5">
              <div className="flex items-center gap-2 text-xs text-white/60"><Wallet className="h-4 w-4 text-signal-300" />{t("home.how.s3.title")}</div>
              <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="mt-3 font-display text-3xl font-extrabold">
                +250
              </motion.div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 1.2 }} className="h-full rounded-full bg-gradient-to-r from-signal-500 to-signal-300" />
              </div>
            </div>
          )}
          {step === 3 && (
            <div className="w-full max-w-[300px]">
              <Candles3D size={260} />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="flex items-center justify-center gap-1 rounded-lg bg-profit py-2 text-xs font-bold text-ink-950"><ArrowUpRight className="h-4 w-4" />{t("common.up")}</div>
                <div className="flex items-center justify-center gap-1 rounded-lg bg-loss py-2 text-xs font-bold"><ArrowDownRight className="h-4 w-4" />{t("common.down")}</div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function StepsSection() {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const refs = useRef<Array<HTMLElement | null>>([]);
  const steps = [
    { k: "s1", icon: KeyRound },
    { k: "s2", icon: CheckCircle2 },
    { k: "s3", icon: Wallet },
    { k: "s4", icon: LineChart },
  ];

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="how" className="relative scroll-mt-20 overflow-x-clip py-24">
      <div className="pointer-events-none absolute left-1/2 top-1/3 -z-10 h-[500px] w-[700px] -translate-x-1/2 glow-blob [--glow:rgba(47,107,255,0.2)]" />
      <div className="container">
        <Heading>{t("home.howTitle")}</Heading>
        <div className="mt-16 grid gap-12 lg:grid-cols-[1.15fr_1fr]">
          {/* sticky laptop */}
          <div className="lg:sticky lg:top-28 lg:h-fit">
            <div className="mx-auto w-full max-w-xl">
              <div className="rounded-t-[22px] border border-white/15 bg-gradient-to-b from-ink-700 to-ink-800 p-3 shadow-glow-lg">
                <div className="aspect-[16/10] overflow-hidden rounded-xl border border-white/10">
                  <LaptopScreen step={active} />
                </div>
              </div>
              <div className="relative mx-auto h-4 w-[112%] -translate-x-[5.4%] rounded-b-[18px] bg-gradient-to-b from-ink-600 to-ink-800">
                <div className="absolute left-1/2 top-0 h-1.5 w-24 -translate-x-1/2 rounded-b-lg bg-ink-900" />
              </div>
            </div>
          </div>
          {/* steps */}
          <ol className="space-y-6 lg:py-[12vh]">
            {steps.map(({ k, icon: Icon }, i) => (
              <motion.li
                key={k}
                ref={(el) => { refs.current[i] = el; }}
                data-i={i}
                animate={{ opacity: active === i ? 1 : 0.45, scale: active === i ? 1 : 0.98 }}
                transition={{ duration: 0.4 }}
                className={cn("glass relative flex gap-5 rounded-3xl p-6 lg:min-h-[26vh]", active === i && "border-signal-300/40 shadow-glow")}
              >
                <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display text-lg font-extrabold transition-colors", active === i ? "bg-gradient-to-b from-signal-400 to-signal-600 text-white" : "bg-white/5 text-white/60")}>
                  {i + 1}
                </span>
                <div>
                  <h3 className="flex items-center gap-2 font-display text-lg font-bold"><Icon className="h-5 w-5 text-signal-300" />{t(`home.how.${k}.title`)}</h3>
                  <p className="mt-2 leading-relaxed text-white/70">{t(`home.how.${k}.text`)}</p>
                </div>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ───────────── Two modes: an interactive switch that morphs the preview ───────────── */
export function ModesSection() {
  const { t } = useI18n();
  const [mode, setMode] = useState<"auto" | "signalMode">("auto");
  return (
    <section id="modes" className="container scroll-mt-20 py-24">
      <Heading>{t("home.modesTitle")}</Heading>
      <div className="mt-10 flex justify-center">
        <div className="relative inline-flex rounded-full border border-white/10 bg-ink-850 p-1.5" role="tablist">
          {(["auto", "signalMode"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn("relative z-10 flex items-center gap-2 rounded-full px-5 py-3 font-display text-xs font-bold transition-colors sm:px-7 sm:text-sm", mode === m ? "text-white" : "text-white/55 hover:text-white")}
            >
              {mode === m && <motion.span layoutId="mode-pill" className="absolute inset-0 -z-10 rounded-full bg-gradient-to-b from-signal-400 to-signal-600 shadow-glow" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
              {m === "auto" ? <Bot className="h-4 w-4" /> : <Hand className="h-4 w-4" />}
              {t(`home.${m}.title`)}
            </button>
          ))}
        </div>
      </div>
      <div className="relative mt-12 overflow-hidden rounded-[32px] border border-white/10 bg-gradient-to-br from-navy-800 via-ink-900 to-ink-950 p-8 sm:p-12">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.45, ease }}
            className="relative grid items-center gap-10 md:grid-cols-[1.1fr_1fr]"
          >
            <div>
              <h3 className="h-display text-3xl sm:text-4xl">{t(`home.${mode}.title`)}</h3>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/75">{t(`home.${mode}.text`)}</p>
              <ul className="mt-7 space-y-3">
                {["b1", "b2", "b3"].map((b, i) => (
                  <motion.li key={b} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.1 }} className="flex items-center gap-3 font-medium text-white/90">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-signal/20"><CheckCircle2 className="h-4 w-4 text-signal-300" /></span>
                    {t(`home.${mode}.${b}`)}
                  </motion.li>
                ))}
              </ul>
            </div>
            <div className="grid place-items-center">
              {mode === "auto" ? (
                <div className="relative">
                  <Radar3D size={260} />
                  <div className="absolute -right-2 bottom-4 rounded-2xl border border-profit/30 bg-ink-850/90 px-4 py-2 text-xs font-bold text-profit backdrop-blur">AUTO · ON</div>
                </div>
              ) : (
                <div className="w-full max-w-xs space-y-3">
                  {[
                    { p: "EUR/USD-OTC", up: true, e: "1 min" },
                    { p: "GBP/JPY-OTC", up: false, e: "5 min" },
                    { p: "BTC-OTC", up: true, e: "30 s" },
                  ].map((s, i) => (
                    <motion.div key={s.p} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.12 }} className="glass flex items-center justify-between rounded-2xl px-4 py-3">
                      <div>
                        <div className="text-sm font-bold">{s.p}</div>
                        <div className="text-xs text-white/50">{s.e}</div>
                      </div>
                      <span className={cn("flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold", s.up ? "bg-profit/15 text-profit" : "bg-loss/15 text-loss")}>
                        {s.up ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                        {s.up ? t("common.up") : t("common.down")}
                      </span>
                    </motion.div>
                  ))}
                  <div className="text-center text-[11px] text-white/40">{t("terminal.demoLabel")}</div>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

/* ───────────── Tools: huge glossy numerals alternating with 3D objects ───────────── */
export function ToolsSection() {
  const { t } = useI18n();
  const rows = [
    { k: "t1", art: <Candles3D size={280} /> },
    { k: "t2", art: <Radar3D size={240} /> },
    { k: "t3", art: <Shield3D size={210} /> },
  ];
  return (
    <section className="container py-24">
      <Heading>{t("home.toolsTitle")}</Heading>
      <div className="mt-16 space-y-20">
        {rows.map(({ k, art }, i) => (
          <motion.div
            key={k}
            initial={{ opacity: 0, y: 60 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8, ease }}
            className={cn("grid items-center gap-10 md:grid-cols-2", i % 2 === 1 && "md:[&>*:first-child]:order-2")}
          >
            <div>
              <motion.div
                initial={{ rotateX: 70, opacity: 0 }}
                whileInView={{ rotateX: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, ease }}
                style={{ transformPerspective: 600 }}
                className="numeral-3d text-[9rem] leading-none sm:text-[11rem]"
                aria-hidden
              >
                {i + 1}
              </motion.div>
              <h3 className="mt-4 font-display text-2xl font-extrabold sm:text-3xl">{t(`home.tools.${k}.title`)}</h3>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-white/70">{t(`home.tools.${k}.text`)}</p>
            </div>
            <div className="relative grid place-items-center">
              <div className="glow-blob absolute h-80 w-80 [--glow:rgba(47,107,255,0.28)]" />
              <div className="relative animate-float-slow">{art}</div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ───────────── FAQ: animated accordion ───────────── */
export function FaqSection() {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>("q1");
  return (
    <section className="container max-w-3xl py-24">
      <Heading>{t("home.faqTitle")}</Heading>
      <div className="mt-12 space-y-3">
        {["q1", "q2", "q3", "q4", "q5", "q6"].map((q) => {
          const isOpen = open === q;
          return (
            <div key={q} className={cn("overflow-hidden rounded-2xl border transition-colors", isOpen ? "border-signal-300/40 bg-ink-800" : "border-white/10 bg-ink-900")}>
              <button onClick={() => setOpen(isOpen ? null : q)} aria-expanded={isOpen} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold text-white">
                {t(`home.faq.${q}.q`)}
                <motion.span animate={{ rotate: isOpen ? 45 : 0 }} className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", isOpen ? "bg-signal text-white" : "bg-white/5 text-white/70")}>
                  <Plus className="h-4 w-4" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }}>
                    <p className="px-6 pb-6 leading-relaxed text-white/70">{t(`home.faq.${q}.a`)}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}
