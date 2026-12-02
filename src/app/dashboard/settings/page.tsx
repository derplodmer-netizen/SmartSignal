import { getT } from "@/lib/i18n/server";
import { PageTitle } from "@/components/dashboard/widgets";
import { SettingsForm } from "@/components/dashboard/settings-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { t } = await getT();
  return (
    <div>
      <PageTitle title={t("dash.settings.title")} />
      <SettingsForm />
    </div>
  );
}
