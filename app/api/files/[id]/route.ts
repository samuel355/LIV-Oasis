import { DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getStorageConfig } from "@/lib/storage";

export async function GET(request: Request, context: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result = await getPool().query<{ entity_type: string; entity_id: string; bucket_name: string; object_key: string; file_name: string }>(
    `SELECT entity_type, entity_id, bucket_name, object_key, file_name
     FROM documents
     WHERE id = $1 AND status = 'uploaded'`,
    [context.params.id]
  );
  const document = result.rows[0];
  if (!document) return NextResponse.json({ error: "Document not found" }, { status: 404 });

  if (document.entity_type === "policy") {
    const permissions = await getUserPermissions(session.id);
    if (!permissions.includes("policies.view") && !permissions.includes("policies.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }
  if (document.entity_type === "resident") {
    const authorizedIds = await getAuthorizedResidentIds(session.id, session.role);
    if (authorizedIds && !authorizedIds.includes(document.entity_id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const storage = getStorageConfig();
    const preview = new URL(request.url).searchParams.get("preview") === "1";
    const downloadUrl = await getSignedUrl(
      storage.client,
      new GetObjectCommand({
        Bucket: document.bucket_name,
        Key: document.object_key,
        ResponseContentDisposition: `${preview ? "inline" : "attachment"}; filename="${document.file_name.replace(/["\r\n]/g, "_")}"`
      }),
      { expiresIn: 900 }
    );
    return NextResponse.redirect(downloadUrl);
  } catch (error) {
    console.error("File download link failed", error);
    return NextResponse.json({ error: "File storage is not configured or available" }, { status: 503 });
  }
}

export async function PATCH(request: Request, context: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as { status?: "uploaded" | "failed" };
  if (!body.status) return NextResponse.json({ error: "Upload status is required" }, { status: 400 });
  const result = await getPool().query(
    `UPDATE documents SET status = $1, uploaded_at = CASE WHEN $1 = 'uploaded' THEN now() ELSE uploaded_at END
     WHERE id = $2 AND uploaded_by = $3 RETURNING id`,
    [body.status, context.params.id, session.id]
  );
  if (!result.rowCount) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, context: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("policies.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await getPool().query<{ bucket_name: string; object_key: string }>(
    "SELECT bucket_name, object_key FROM documents WHERE id = $1 AND entity_type = 'policy' AND status = 'uploaded'",
    [context.params.id]
  );
  if (!result.rows[0]) return NextResponse.json({ error: "Policy document not found" }, { status: 404 });
  try {
    const storage = getStorageConfig();
    await storage.client.send(new DeleteObjectCommand({ Bucket: result.rows[0].bucket_name, Key: result.rows[0].object_key }));
  } catch (error) {
    console.error("Policy file deletion failed", error);
    return NextResponse.json({ error: "The stored file could not be deleted" }, { status: 503 });
  }
  await getPool().query("DELETE FROM documents WHERE id = $1 AND entity_type = 'policy'", [context.params.id]);
  return NextResponse.json({ ok: true });
}
