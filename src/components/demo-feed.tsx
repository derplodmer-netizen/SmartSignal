"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Activity, ArrowDownRight, ArrowUpRight, ChevronsLeft, Info, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "./brand";
import { Skeleton } from "./ui";
import { useI18n } from "@/lib/i18n/client";
import { cn, fmtExpiry, money } from "@/lib/utils";
import type { DemoTrade } from "@/lib/demo-feed";

/**
 * DEMO trades feed — generated trades, NOT real user trades.
 * Each card carries a DEMO badge; the full disclosure lives on the Risks page (/risks#demo-feed).
 * Wins AND losses, no aggregate statistics, no "LIVE" wording.
 */
function useDemoFeed(count: number) {
  const [items, setItems] = useState<DemoTrade[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const res = await fetch(`/api/demo-feed?count=${count}`, { cache: "no-store" });
        const data = await res.json();
        if (!alive) return;
        if (!res.ok) throw new Error(`demo feed ${res.status}`);
        // Only an explicit "enabled: false" from the server hides the feed.
        setEnabled(data.enabled !== false);
        setItems(data.items ?? []);
        timer = setTimeout(load, Math.max(3, Number(data.intervalSec) || 6) * 1000);
      } catch {
        timer = setTimeout(load, 10_000);
      }
    };
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [count]);
  return { items, enabled };
}

function FeedHeader({ onCollapse }: { onCollapse?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
      <div className="flex items-center gap-1.5 font-display text-xs font-bold text-white">
        <Activity className="h-4 w-4 text-signal-300" />
        {t("feed.railTitle")}
      </div>
      <Link href="/risks#demo-feed" className="ml-auto rounded-md p-1 text-white/40 transition hover:bg-white/5 hover:text-white" title={t("feed.riskLink")} aria-label={t("feed.riskLink")}>
        <Info className="h-4 w-4" />
      </Link>
      {onCollapse && (
        <button onClick={onCollapse} className="-mr-1 rounded-md p-1 text-white/50 transition hover:bg-white/5 hover:text-white" title={t("feed.collapse")} aria-label={t("feed.collapse")}>
          <ChevronsLeft className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/** Compact list used in the left rail (site) and inside the dashboard sidebar. */
export function DemoFeed({ count = 10, className, onCollapse }: { count?: number; className?: string; onCollapse?: () => void }) {
  const { t } = useI18n();
  const { items, enabled } = useDemoFeed(count);
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <FeedHeader onCollapse={onCollapse} />
      {!enabled ? (
        <div className="rounded-xl border border-white/5 p-4 text-center text-xs text-muted">{t("feed.disabled")}</div>
      ) : !items ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : (
        <ul className="min-h-0 flex-1 space-y-1 overflow-hidden [mask-image:linear-gradient(to_bottom,black_80%,transparent)]">
          <AnimatePresence initial={false}>
            {items.map((it) => (
              <motion.li
                key={it.id}
                layout
                initial={{ opacity: 0, x: -24, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-ink-850/80 px-2 py-1.5"
              >
                <Avatar name={it.avatarInitials} hue={it.avatarHue} size={22} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-semibold text-white">{it.nickname}</div>
                  <div className="flex items-center gap-1 text-[10px] text-muted">
                    <span className="truncate text-white/70">{it.pair}</span>
                    <span className={cn("inline-flex shrink-0 items-center", it.direction === "UP" ? "text-profit" : "text-loss")}>
                      {it.direction === "UP" ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    </span>
                    <span className="shrink-0">{fmtExpiry(it.expirySec, t)}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={cn("font-mono text-[11px] font-bold tabular-nums", it.win ? "text-profit" : "text-loss")}>
                    {it.win ? "+" : ""}{money(it.profit)}
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

const RAIL_KEY = "ss_demo_rail";

/**
 * Public-site layout wrapper: collapsible demo rail on the left (xl+), content shifts only while it is open.
 * Collapsed by default so the main composition stays centred; the choice is remembered per browser.
 * On smaller screens a floating button opens the feed in a drawer.
 */
export function DemoRailLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [railOpen, setRailOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    try {
      setRailOpen(localStorage.getItem(RAIL_KEY) === "open");
    } catch {}
  }, []);
  const setRail = (v: boolean) => {
    setRailOpen(v);
    try {
      localStorage.setItem(RAIL_KEY, v ? "open" : "closed");
    } catch {}
  };

  return (
    <>
      {/* desktop rail */}
      <aside
        aria-hidden={!railOpen}
        className={cn(
          "fixed bottom-0 left-0 top-16 z-30 hidden w-[224px] border-r border-white/[0.06] bg-ink-950/85 px-2.5 py-3 backdrop-blur-xl transition-transform duration-300 ease-out xl:flex",
          railOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {railOpen && <DemoFeed count={18} className="w-full" onCollapse={() => setRail(false)} />}
      </aside>

      {/* collapsed tab */}
      <button
        onClick={() => setRail(true)}
        className={cn(
          "fixed left-0 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-2 rounded-r-xl border border-l-0 border-white/10 bg-ink-850/90 px-1.5 py-3 text-white/70 shadow-glow backdrop-blur transition-all duration-300 hover:text-white xl:flex",
          railOpen ? "pointer-events-none -translate-x-full opacity-0" : "translate-x-0 opacity-100",
        )}
        title={t("feed.expand")}
        aria-label={t("feed.expand")}
      >
        <Activity className="h-4 w-4 text-signal-300" />
        <span className="font-display text-[10px] font-bold [writing-mode:vertical-rl] rotate-180">{t("feed.railTitle")}</span>
      </button>

      <div className={cn("transition-[padding] duration-300 ease-out", railOpen && "xl:pl-[224px]")}>{children}</div>

      {/* mobile / tablet: floating button + drawer */}
      <button
        onClick={() => setDrawer(true)}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-white/10 bg-ink-850/90 px-4 py-2.5 text-sm font-semibold text-white shadow-glow backdrop-blur xl:hidden"
      >
        <Activity className="h-4 w-4 text-signal-300" />
        {t("feed.railTitle")}
      </button>
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button className="absolute inset-0 bg-black/70" onClick={() => setDrawer(false)} aria-label={t("common.close")} />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="relative flex h-full w-[240px] max-w-[80vw] flex-col border-r border-white/10 bg-ink-900 p-3"
            >
              <button onClick={() => setDrawer(false)} className="absolute right-2 top-2 rounded-lg p-1 text-muted hover:text-white" aria-label={t("common.close")}>
                <X className="h-5 w-5" />
              </button>
              <DemoFeed count={14} className="mt-8 h-full" />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
