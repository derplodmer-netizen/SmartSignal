"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { PageTitle } from "@/components/dashboard/widgets";
import { UsersTable, type DevUser } from "@/components/dev/users-table";
import { AccessModal } from "@/components/dev/modals";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const FILTERS = ["", "PENDING_VERIFICATION", "NOT_REFERRAL", "ACTIVE", "SUSPENDED", "BLOCKED", "BLOGGER"];

export default function DevAccess() {
  const { t } = useI18n();
  const [user, setUser] = useState<DevUser | null>(null);
  const [status, setStatus] = useState("PENDING_VERIFICATION");
  const [reloadKey, setReloadKey] = useState(0);
  return (
    <div className="space-y-5">
      <PageTitle title={t("dev.menu.access")} />
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f || "all"} onClick={() => setStatus(f)} className={cn("rounded-xl border px-3 py-1.5 text-sm", status === f ? "border-signal/50 bg-signal/10 font-semibold text-signal" : "border-white/10 text-muted hover:text-white")}>
            {f === "BLOGGER" ? t("dev.roleBlogger") : f ? t(`dash.access.status.${f}`) : t("common.all")}
          </button>
        ))}
      </div>
      <UsersTable status={status || undefined} reloadKey={reloadKey} action={(u) => <Button size="sm" variant="outline" onClick={() => setUser(u)}>{t("dev.access.title")}</Button>} />
      <AccessModal user={user} onClose={() => setUser(null)} onDone={() => setReloadKey((k) => k + 1)} />
    </div>
  );
}
