import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import InstitutionsWorkspace from "./institutions-workspace";

export default async function InstitutionsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (
    !["super_admin", "administrator", "institution_admin"].includes(
      session.role,
    )
  )
    redirect("/");
  return <InstitutionsWorkspace canCreate={session.role === "super_admin"} />;
}
