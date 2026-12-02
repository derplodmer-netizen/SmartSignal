"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BookOpen,
  Coins,
  History,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Radio,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar, Logo } from "@/components/brand";
import { LanguageSwitcher } from "@/components/language-switcher";
import { DemoFeed } from "@/components/demo-feed";
import { useI18n } from "@/lib/i18n/client";
import { useFetch, useStream } from "@/lib/hooks";
import { apiFetch, cn } from "@/lib/utils";

export interface ShellUser {
  username: string;
  email: string;
  avatar: string | null;
  tokenBalance: number;
  connection: string | null;
  demoMode: boolean;
  isBlogger: boolean;
}

const MENU = [
  { href: "/dashboard", key: "overview", icon: LayoutDashboard },
  { href: "/dashboard/trading", key: "trading", icon: LineChart },
  { href: "/dashboard/signals", key: "signals", icon: Radio },
  { href: "/dashboard/history", key: "history", icon: History },
  { href: "/dashboard/tokens", key: "tokens", icon: Coins },
  { href: "/dashboard/deposit", key: "deposit", icon: Wallet },
  { href: "/dashboard/results", key: "results", icon: Trophy },
  { href: "/dashboard/settings", key: "settings", icon: Settings },
  { href: "/academy", key: "academy", icon: BookOpen },
  { href: "/risks", key: "risks", icon: ShieldAlert },
];

export function DashboardShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const { t } = useI18n();
  const path = usePathname();
  const router = useRouter();
  const [mobile, setMobile] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifs = useFetch<{ items: Array<{ id: string; type: string; title: string; body: string; createdAt: string; readAt: string | null }> }>(
    notifOpen ? "/api/notifications" : null,
    [notifOpen],
  );
  const popRef = useRef<HTMLDivElement>(null);

  useStream({
    notifications: (d) => setUnread(Number((d as { unread?: number }).unread ?? 0)),
    trades: () => router.refresh(),
  });

  useEffect(() => {
    const onClick = (e: MouseEvent) => popRef.current && !popRef.current.contains(e.target as Node) && setNotifOpen(false);
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  async function markRead() {
    await apiFetch("/api/notifications", { method: "POST" });
    setUnread(0);
    notifs.reload();
  }

  const nav = (
    <nav className="flex flex-col gap-0.5 p-3">
      {[...MENU, ...(user.isBlogger ? [{ href: "/developer", key: "admin", icon: ShieldCheck }] : [])].map(({ href, key, icon: Icon }) => {
        const active = href === "/dashboard" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setMobile(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
              active ? "bg-signal/10 font-semibold text-signal" : "text-muted hover:bg-white/[0.04] hover:text-white",
            )}
          >
            <Icon className="h-4 w-4" /> {t(`dash.menu.${key}`)}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="app-bg min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-white/[0.05] bg-ink-950/70 lg:flex">
        <div className="flex h-16 items-center px-5"><Logo href="/dashboard" /></div>
        {nav}
        <div className="min-h-0 flex-1 border-t border-white/[0.05] px-3 pt-3">
          <DemoFeed count={8} className="h-full" />
        </div>
        <div className="p-3">
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-white/[0.04] hover:text-white">
            <LogOut className="h-4 w-4" /> {t("common.logout")}
          </button>
        </div>
      </aside>

      <AnimatePresence>
        {mobile && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button className="absolute inset-0 bg-black/70" onClick={() => setMobile(false)} aria-label="close" />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} className="relative h-full w-72 overflow-y-auto border-r border-white/10 bg-ink-900">
              <div className="flex h-16 items-center justify-between px-5">
                <Logo href="/dashboard" />
                <button onClick={() => setMobile(false)} className="p-1 text-muted"><X className="h-5 w-5" /></button>
              </div>
              {nav}
              <div className="p-3">
                <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted hover:text-white"><LogOut className="h-4 w-4" /> {t("common.logout")}</button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/[0.05] bg-ink-950/75 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2">
            <button className="rounded-lg p-2 text-muted hover:bg-white/5 lg:hidden" onClick={() => setMobile(true)} aria-label={t("nav.menu")}><Menu className="h-5 w-5" /></button>
            <span className="lg:hidden"><Logo href="/dashboard" /></span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <Link href="/dashboard/tokens" className="hidden items-center gap-2 rounded-xl border border-white/[0.07] bg-ink-850 px-3 py-1.5 sm:flex" title={t("dash.header.tokens")}>
              <Coins className="h-4 w-4 text-signal" />
              <span className="font-mono text-sm font-semibold tabular-nums">{user.tokenBalance}</span>
              <span className="text-xs text-muted">{t("dash.header.tokens")}</span>
            </Link>
            <span
              className={cn(
                "hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium md:flex",
                user.connection === "CONNECTED" ? "bg-signal/10 text-signal" : "bg-loss/10 text-loss",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", user.connection === "CONNECTED" ? "animate-pulse-dot bg-signal" : "bg-loss")} />
              {user.connection === "CONNECTED" ? t("dash.header.connected") : t("dash.header.disconnected")}
            </span>
            <div className="relative" ref={popRef}>
              <button onClick={() => setNotifOpen((v) => !v)} className="relative rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white" aria-label={t("dash.header.notifications")}>
                <Bell className="h-5 w-5" />
                {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-signal px-1 text-[10px] font-bold text-white">{unread}</span>}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-2xl border border-white/10 bg-ink-850 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
                    <span className="text-sm font-semibold">{t("dash.header.notifications")}</span>
                    <button onClick={markRead} className="text-xs text-signal hover:underline">{t("dash.header.markRead")}</button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {(notifs.data?.items ?? []).length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-muted">{t("dash.header.noNotifications")}</div>
                    ) : (
                      notifs.data!.items.map((n) => (
                        <div key={n.id} className={cn("border-b border-white/[0.04] px-4 py-3 text-sm", !n.readAt && "bg-signal/[0.04]")}>
                          <div className="text-white">{n.type === "DEPOSIT" ? t("dash.deposit.credited", { tokens: n.body }) : n.title}</div>
                          <div className="mt-0.5 text-[11px] text-muted">{new Date(n.createdAt).toLocaleString()}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <LanguageSwitcher compact />
            <Link href="/dashboard/settings" className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-white/5" title={t("dash.header.profile")}>
              <Avatar name={user.username} src={user.avatar} size={32} />
              <span className="hidden max-w-[120px] truncate text-sm font-medium xl:inline">{user.username}</span>
            </Link>
          </div>
        </header>
        {user.demoMode && (
          <div className="border-b border-amber-400/20 bg-amber-400/[0.07] px-6 py-2 text-center text-xs font-medium text-amber-200">{t("common.demoModeBanner")}</div>
        )}
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
