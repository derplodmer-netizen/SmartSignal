"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, LogIn, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./brand";
import { LanguageSwitcher } from "./language-switcher";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const { t } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const links = [
    { href: "/", label: t("nav.home") },
    { href: signedIn ? "/dashboard/trading" : "/#modes", label: t("nav.trading") },
    { href: "/academy", label: t("nav.academy") },
    { href: "/risks", label: t("nav.risks") },
    { href: "/how-to-use", label: t("nav.instructions") },
  ];

  return (
    <header className={cn("sticky top-0 z-40 transition-all duration-300", scrolled || open ? "border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl" : "border-b border-transparent bg-transparent")}>
      <div className="container flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1 backdrop-blur lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn("relative rounded-full px-4 py-2 text-sm font-medium transition hover:text-white", path === l.href ? "text-white" : "text-white/60")}
            >
              {path === l.href && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-signal/25 ring-1 ring-signal-300/30" />}
              <span className="relative">{l.label}</span>
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {signedIn ? (
            <Link href="/dashboard" className="btn-shine hidden h-10 items-center gap-2 rounded-full bg-gradient-to-b from-signal-400 to-signal-600 px-5 text-sm font-bold text-white shadow-glow transition hover:brightness-110 sm:inline-flex">
              <LayoutDashboard className="h-4 w-4" /> {t("common.dashboard")}
            </Link>
          ) : (
            <a href="/api/auth/login" className="btn-shine hidden h-10 items-center gap-2 rounded-full bg-gradient-to-b from-signal-400 to-signal-600 px-5 text-sm font-bold text-white shadow-glow transition hover:brightness-110 sm:inline-flex">
              <LogIn className="h-4 w-4" /> {t("common.loginWithBinodex")}
            </a>
          )}
          <button className="rounded-lg p-2 text-muted hover:bg-white/5 lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={t("nav.menu")}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-white/5 lg:hidden">
            <div className="container flex flex-col gap-1 py-3">
              {links.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-white/90 hover:bg-white/5">
                  {l.label}
                </Link>
              ))}
              {signedIn ? (
                <Link href="/dashboard" className="mt-2 rounded-xl bg-signal px-4 py-3 text-center text-sm font-semibold text-white">
                  {t("common.dashboard")}
                </Link>
              ) : (
                <a href="/api/auth/login" className="mt-2 rounded-xl bg-signal px-4 py-3 text-center text-sm font-semibold text-white">
                  {t("common.loginWithBinodex")}
                </a>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
