"use client";

import { Activity, Coins, FileText, History, KeyRound, LayoutDashboard, LineChart, LogOut, Menu, Radio, Settings, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/brand";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useI18n } from "@/lib/i18n/client";
import { apiFetch, cn } from "@/lib/utils";

const MENU = [
  { href: "/developer", key: "overview", icon: LayoutDashboard },
  { href: "/developer/users", key: "users", icon: Users },
  { href: "/developer/trading", key: "trading", icon: LineChart },
  { href: "/developer/tokens", key: "tokens", icon: Coins },
  { href: "/developer/access", key: "access", icon: KeyRound },
  { href: "/developer/signals", key: "signals", icon: Radio },
  { href: "/developer/operations", key: "history", icon: History },
  { href: "/developer/settings", key: "settings", icon: Settings },
  { href: "/developer/logs", key: "logs", icon: FileText },
];

export function DevShell({ children, actor }: { children: React.ReactNode; actor: { role: "DEVELOPER" | "BLOGGER"; name: string | null } }) {
  const { t } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  async function logout() {
    // A blogger keeps their normal Smart Signal session and simply returns to the dashboard.
    if (actor.role === "BLOGGER") {
      window.location.href = "/dashboard";
      return;
    }
    await apiFetch("/api/developer/logout", { method: "POST" });
    window.location.href = "/developer/login";
  }

  const nav = (
    <nav className="flex flex-col gap-0.5 p-3">
      {MENU.map(({ href, key, icon: Icon }) => {
        const active = href === "/developer" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition", active ? "bg-signal/10 font-semibold text-signal" : "text-muted hover:bg-white/[0.04] hover:text-white")}>
            <Icon className="h-4 w-4" /> {t(`dev.menu.${key}`)}
          </Link>
        );
      })}
      <button onClick={logout} className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-white/[0.04] hover:text-white">
        <LogOut className="h-4 w-4" /> {actor.role === "BLOGGER" ? t("dev.backToDashboard") : t("dev.menu.logout")}
      </button>
    </nav>
  );

  return (
    <div className="app-bg min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen overflow-y-auto border-r border-white/[0.05] bg-ink-950/80 lg:block">
        <div className="flex h-16 items-center px-5"><Logo href="/developer" /></div>
        <div className="mx-5 mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-widest text-signal"><Activity className="h-3 w-3" />{t("dev.title")}</div>
        {nav}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} aria-label="close" />
          <aside className="relative h-full w-72 overflow-y-auto bg-ink-900">
            <div className="flex h-16 items-center justify-between px-5"><Logo href="/developer" /><button onClick={() => setOpen(false)}><X className="h-5 w-5 text-muted" /></button></div>
            {nav}
          </aside>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[0.05] bg-ink-950/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2">
            <button className="rounded-lg p-2 text-muted lg:hidden" onClick={() => setOpen(true)} aria-label="menu"><Menu className="h-5 w-5" /></button>
            <span className="font-mono text-xs font-bold tracking-widest text-signal">{t("dev.title")}</span>
            <span className={cn("ml-2 rounded-md border px-2 py-0.5 text-[11px] font-semibold", actor.role === "BLOGGER" ? "border-amber-400/30 text-amber-300" : "border-signal/30 text-signal-300")}>
              {actor.role === "BLOGGER" ? `${t("dev.roleBlogger")}${actor.name ? ` · ${actor.name}` : ""}` : t("dev.roleDeveloper")}
            </span>
          </div>
          <LanguageSwitcher />
        </header>
        <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
