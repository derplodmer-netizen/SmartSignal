"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BellRing, TrendingUp, Wallet, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { apiFetch } from "@/lib/utils";

interface Item {
  id: string;
  type: string;
  title: string;
  body: string;
}

/**
 * Pop-up messages in the corner of the dashboard:
 *  - "While you were away" — real results of the bot's signals during the user's absence,
 *  - "Top up your deposit" — tokens are below the trading minimum.
 * Refetched whenever the unread counter changes (server-sent events). If the tab is in the
 * background and the browser allows notifications, the same message is shown as a system notification.
 */
export function EngagementPopups({ unread }: { unread: number }) {
  const { t } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("unsupported");
  const shown = useRef(new Set<string>());

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: Item[] }>("/api/notifications?popup=1");
    if (!res.ok) return;
    setItems(res.data.items);
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted" && document.hidden) {
      for (const it of res.data.items) {
        if (shown.current.has(it.id)) continue;
        try {
          new Notification(it.title, { body: it.body, icon: "/favicon.ico", tag: it.id });
        } catch {
          /* some browsers only allow notifications from a service worker */
        }
      }
    }
    for (const it of res.data.items) shown.current.add(it.id);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) setPerm(Notification.permission);
  }, []);
  useEffect(() => {
    void load();
  }, [load, unread]);

  async function dismiss(id: string) {
    setItems((list) => list.filter((i) => i.id !== id));
    await apiFetch("/api/notifications", { method: "POST", json: { id } });
  }

  async function enableBrowser() {
    try {
      setPerm(await Notification.requestPermission());
    } catch {
      setPerm("denied");
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex flex-col items-end gap-3 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px]">
      <AnimatePresence>
        {items.map((it) => {
          const deposit = it.type === "DEPOSIT_REQUIRED";
          const Icon = deposit ? Wallet : TrendingUp;
          return (
            <motion.div
              key={it.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              role="status"
              className="pointer-events-auto w-full overflow-hidden rounded-2xl border border-white/10 bg-ink-900/95 shadow-[0_20px_60px_-20px_rgba(61,123,255,0.55)] backdrop-blur"
            >
              <div className={deposit ? "h-1 bg-gradient-to-r from-amber-400 to-orange-500" : "h-1 bg-gradient-to-r from-signal to-cyan-400"} />
              <div className="flex gap-3 p-4">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${deposit ? "bg-amber-400/15 text-amber-300" : "bg-signal/15 text-signal"}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{it.title}</p>
                    <button onClick={() => dismiss(it.id)} className="-m-1 rounded-md p-1 text-muted hover:bg-white/5 hover:text-white" aria-label={t("notify.dismiss")}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-white/75">{it.body}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link
                      href={deposit ? "/dashboard/deposit" : "/dashboard/trading"}
                      onClick={() => dismiss(it.id)}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${deposit ? "bg-amber-400 text-ink-950 hover:bg-amber-300" : "bg-signal text-white hover:bg-signal/90"}`}
                    >
                      {deposit ? t("notify.depositCta") : t("notify.missedCta")}
                    </Link>
                    {perm === "default" && (
                      <button onClick={enableBrowser} className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-white/5 hover:text-white">
                        <BellRing className="h-3.5 w-3.5" /> {t("notify.enableBrowser")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
