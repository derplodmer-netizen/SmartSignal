import { getT } from "@/lib/i18n/server";
import { PageTitle } from "@/components/dashboard/widgets";
import { HistoryView } from "@/components/dashboard/history-view";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const { t } = await getT();
  return (
    <div>
      <PageTitle title={t("dash.history.title")} />
      <HistoryView />
    </div>
  );
}
