"use client";

import { PageTitle } from "@/components/dashboard/widgets";
import { UsersTable } from "@/components/dev/users-table";
import { useI18n } from "@/lib/i18n/client";

export default function DevUsers() {
  const { t } = useI18n();
  return (
    <div>
      <PageTitle title={t("dev.menu.users")} />
      <UsersTable />
    </div>
  );
}
