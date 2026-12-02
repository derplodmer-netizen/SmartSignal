import { redirect } from "next/navigation";
import { getAdminActor } from "@/lib/session";
import { DevShell } from "@/components/dev/shell";

export const dynamic = "force-dynamic";

export default async function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const actor = await getAdminActor();
  if (!actor) redirect("/developer/login");
  return <DevShell actor={actor.role === "BLOGGER" ? { role: "BLOGGER", name: actor.username } : { role: "DEVELOPER", name: null }}>{children}</DevShell>;
}
