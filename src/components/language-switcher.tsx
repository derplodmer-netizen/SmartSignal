"use client";

import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";
import { apiFetch, cn } from "@/lib/utils";

export function LanguageSwitcher({ compact }: { compact?: boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  async function choose(l: Locale) {
    setOpen(false);
    if (l === locale) return;
    await apiFetch("/api/lang", { method: "POST", json: { locale: l } });
    router.refresh();
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted transition hover:bg-white/5 hover:text-white"
        aria-label={t("nav.language")}
        aria-expanded={open}
      >
        <Globe className="h-4 w-4" />
        <span className="font-semibold uppercase">{locale}</span>
        {!compact && <span className="sr-only">{LOCALE_LABELS[locale]}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-40 overflow-hidden rounded-xl border border-white/10 bg-ink-850 py-1 shadow-2xl">
          {LOCALES.map((l) => (
            <button
              key={l}
              onClick={() => choose(l)}
              className={cn("flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-white/5", l === locale ? "text-signal" : "text-white/90")}
            >
              {LOCALE_LABELS[l]}
              <span className="text-[10px] uppercase text-muted">{l}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
