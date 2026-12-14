import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import CommunityEventsWorkspace from "./community-events-workspace";

export default async function CommunityEventsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await getPool().query(
    `SELECT e.*, creator.full_name AS creator_name, creator.email AS creator_email,
            COALESCE((SELECT json_agg(json_build_object('id', image.id, 'image_url', image.image_url) ORDER BY image.sort_order, image.created_at)
                      FROM community_event_images image WHERE image.event_id = e.id), '[]') AS images
     FROM community_events e LEFT JOIN users creator ON creator.id = e.created_by
     WHERE e.institution_id = $1 ORDER BY e.event_date DESC, e.created_at DESC`,
    [session.institutionId],
  );
  return (
    <CommunityEventsWorkspace
      initialEvents={result.rows}
      canEdit={true}
      canAdmin={["super_admin", "administrator", "institution_admin"].includes(
        session.role,
      )}
    />
  );
}
