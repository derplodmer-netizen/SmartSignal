"use client";

import { animate, motion, useInView, useMotionValue, useSpring, useTransform } from "framer-motion";
import { BookOpen, Languages, Repeat2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Particles } from "./particles";
import { Bars3D, Coin3D } from "./objects3d";
import { useI18n } from "@/lib/i18n/client";

function Counter({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.4, ease: "easeOut", onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref}>{v}</span>;
}

/** Hero: falling particles, glossy objects that drift with the pointer, glowing brand title, honest platform facts. */
export function Hero() {
  const { t } = useI18n();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 });
  const sy = useSpring(my, { stiffness: 60, damping: 18 });
  const near = { x: useTransform(sx, (v) => v * 28), y: useTransform(sy, (v) => v * 28) };
  const far = { x: useTransform(sx, (v) => v * -14), y: useTransform(sy, (v) => v * -14) };

  function onMove(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  }

  const stats = [
    { n: 2, label: t("hero.stats.modes"), icon: Repeat2 },
    { n: 6, label: t("hero.stats.langs"), icon: Languages },
    { n: 10, label: t("hero.stats.lessons"), icon: BookOpen },
  ];

  return (
    <section onPointerMove={onMove} className="relative isolate -mt-16 overflow-hidden bg-ink-950 pt-16">
      {/* scene */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-[38%] h-[620px] w-[920px] -translate-x-1/2 -translate-y-1/2 glow-blob [--glow:rgba(47,107,255,0.32)]" />
        <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-ink-950 to-transparent" />
        <div className="grid-bg absolute inset-0 opacity-70" />
        <Particles className="absolute inset-0 h-full w-full" />
      </div>

      <motion.div style={far} className="pointer-events-none absolute right-[6%] top-24 hidden md:block">
        <div className="animate-float" style={{ ["--r" as string]: "-12deg" }}>
          <Coin3D glyph="₿" size={110} />
        </div>
      </motion.div>
      <motion.div style={near} className="pointer-events-none absolute left-[4%] top-[46%] hidden lg:block">
        <div className="animate-float-slow" style={{ ["--r" as string]: "10deg" }}>
          <Coin3D glyph="$" size={86} />
        </div>
      </motion.div>
      <motion.div style={near} className="pointer-events-none absolute left-[12%] top-24 hidden lg:block opacity-80">
        <div className="animate-float" style={{ ["--r" as string]: "18deg", animationDelay: "-3s" }}>
          <Coin3D glyph="Ξ" size={58} />
        </div>
      </motion.div>

      <div className="container relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center pb-24 pt-16 text-center">
        <motion.h1
          initial={{ opacity: 0, y: 30, filter: "blur(12px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
          className="h-display text-[clamp(2.6rem,8vw,6.5rem)] uppercase"
        >
          <span className="text-gloss">Smart Signal</span>
          <span className="mt-3 block text-[0.34em] font-bold leading-tight tracking-[-0.01em] text-white/95">{t("hero.tagline")}</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25 }}
          className="mx-auto mt-7 max-w-2xl text-base font-medium leading-relaxed text-white/75 sm:text-lg"
        >
          {t("hero.subtitle")}
        </motion.p>

        <div className="mt-10 grid w-full max-w-2xl grid-cols-3 gap-3 sm:gap-4">
          {stats.map(({ n, label, icon: Icon }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.4 + i * 0.1 }}
              className="glass rounded-2xl px-3 py-4 sm:px-5"
            >
              <div className="flex items-center justify-center gap-2">
                <span className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl"><Counter to={n} /></span>
                <Icon className="h-5 w-5 text-signal-300" />
              </div>
              <div className="mt-1 text-xs font-semibold text-white/70 sm:text-sm">{label}</div>
            </motion.div>
          ))}
        </div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }} className="mt-10 flex flex-wrap justify-center gap-3">
          <a href="/api/auth/login" className="btn-shine inline-flex h-14 items-center rounded-full bg-gradient-to-b from-signal-400 to-signal-600 px-9 font-bold text-white shadow-glow transition hover:brightness-110">
            {t("hero.start")}
          </a>
          <Link href="#how" className="inline-flex h-14 items-center rounded-full border border-white/15 bg-white/[0.03] px-8 font-semibold text-white backdrop-blur transition hover:border-signal-300/60 hover:bg-white/[0.06]">
            {t("hero.how")}
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, delay: 0.5, ease: "easeOut" }}
          className="pointer-events-none mt-14"
        >
          <motion.div style={far}>
            <div className="animate-float-slow">
              <Bars3D size={300} />
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
