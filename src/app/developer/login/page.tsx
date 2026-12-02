import { redirect } from "next/navigation";
import { getAdminActor } from "@/lib/session";
import { DeveloperLoginForm } from "./login-form";

export const dynamic = "force-dynamic";

/** Already signed in as developer or trader-blogger → straight to the panel. */
export default async function DeveloperLoginPage() {
  const actor = await getAdminActor().catch(() => null);
  if (actor) redirect("/developer");
  return <DeveloperLoginForm />;
}
