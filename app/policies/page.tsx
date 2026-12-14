import { redirect } from "next/navigation";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import PoliciesWorkspace from "./policies-workspace";

export default async function PoliciesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const permissions = await getUserPermissions(session.id);
  if (
    !permissions.includes("policies.view") &&
    !permissions.includes("policies.manage")
  )
    redirect("/");
  const result = await getPool().query(
    `SELECT p.id, p.title, p.category, p.summary, p.content, p.is_published,
            p.display_order,
            COALESCE(json_agg(json_build_object(
              'id', d.id, 'file_name', d.file_name, 'mime_type', d.mime_type,
              'size_bytes', d.size_bytes
            ) ORDER BY d.uploaded_at DESC NULLS LAST, d.created_at DESC)
            FILTER (WHERE d.id IS NOT NULL), '[]'::json) AS files
     FROM policies_procedures p
     LEFT JOIN documents d
       ON d.entity_type = 'policy' AND d.entity_id = p.id AND d.status = 'uploaded'
     WHERE p.institution_id = $1 AND (p.is_published = true OR $2 = true)
     GROUP BY p.id
     ORDER BY p.display_order, p.title`,
    [session.institutionId, permissions.includes("policies.manage")],
  );
  return (
    <PoliciesWorkspace
      initialPolicies={result.rows}
      canManage={permissions.includes("policies.manage")}
    />
  );
}
