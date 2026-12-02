import { getT } from "@/lib/i18n/server";
import { PageTitle } from "@/components/dashboard/widgets";
import { TokensView } from "@/components/dashboard/tokens-view";

export const dynamic = "force-dynamic";

export default async function TokensPage() {
  const { t } = await getT();
  return (
    <div>
      <PageTitle title={t("dash.tokens.title")} />
      <TokensView />
    </div>
  );
}
