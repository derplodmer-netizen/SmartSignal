import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DemoRailLayout } from "@/components/demo-feed";
import { getCurrentUser } from "@/lib/session";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser().catch(() => null);
  return (
    <>
      <SiteHeader signedIn={Boolean(user)} />
      <DemoRailLayout>
        <main>{children}</main>
        <SiteFooter />
      </DemoRailLayout>
    </>
  );
}
