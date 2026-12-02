"use client";

import { useState } from "react";
import { Button, Notice } from "@/components/ui";
import { PageTitle } from "@/components/dashboard/widgets";
import { UsersTable, type DevUser } from "@/components/dev/users-table";
import { TokenModal } from "@/components/dev/modals";
import { useI18n } from "@/lib/i18n/client";

export default function DevTokens() {
  const { t } = useI18n();
  const [user, setUser] = useState<DevUser | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  return (
    <div className="space-y-5">
      <PageTitle title={t("dev.menu.tokens")} />
      <Notice tone="info">{t("dash.tokens.notMoney")}</Notice>
      <UsersTable reloadKey={reloadKey} action={(u) => <Button size="sm" variant="outline" onClick={() => setUser(u)}>{t("dev.tokens.title")}</Button>} />
      <TokenModal user={user} onClose={() => setUser(null)} onDone={() => setReloadKey((k) => k + 1)} />
    </div>
  );
}
