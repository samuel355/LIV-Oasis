import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import CurrentDateTime from "@/app/components/current-date-time";
import NotificationsPage from "./notifications-page";

export default async function NotificationsRoute() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <main className="app-shell">
      <div className="notifications-clock">
        <CurrentDateTime />
      </div>
      <NotificationsPage />
    </main>
  );
}
