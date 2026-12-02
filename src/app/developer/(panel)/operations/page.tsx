"use client";

import { useState } from "react";
import { PageTitle } from "@/components/dashboard/widgets";
import { LogTable } from "@/components/dev/log-table";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export default function DevOperations() {
  const { t } = useI18n();
  const [kind, setKind] = useState<"commands" | "tokens">("commands");
  return (
    <div className="space-y-5">
      <PageTitle title={t("dev.menu.history")} />
      <div className="flex gap-2">
        {(["commands", "tokens"] as const).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={cn("rounded-xl border px-3.5 py-1.5 text-sm", kind === k ? "border-signal/50 bg-signal/10 font-semibold text-signal" : "border-white/10 text-muted hover:text-white")}>
            {t(`dev.logs.${k}`)}
          </button>
        ))}
      </div>
      <LogTable kind={kind} />
    </div>
  );
}
