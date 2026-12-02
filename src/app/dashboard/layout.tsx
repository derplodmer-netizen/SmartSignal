import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { env } from "@/lib/env";
import { DashboardShell } from "@/components/dashboard/shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <DashboardShell
      user={{
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        tokenBalance: user.tokenBalance?.balance ?? 0,
        connection: user.binodexAccount?.connectionStatus ?? null,
        demoMode: env.demoMode,
        isBlogger: user.role === "BLOGGER",
      }}
    >
      {children}
    </DashboardShell>
  );
}
