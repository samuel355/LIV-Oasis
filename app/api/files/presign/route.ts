import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getStorageConfig, MAX_FILE_SIZE } from "@/lib/storage";
import { isAllowedAttachment } from "@/lib/file-types";
import { getAuthorizedResidentIds } from "@/lib/access";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as {
    entityType?: string;
    entityId?: string;
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
    category?: string;
    expiresOn?: string;
  };
  if (
    !body.entityType ||
    !body.entityId ||
    !body.fileName ||
    !body.mimeType ||
    !body.sizeBytes
  ) {
    return NextResponse.json(
      { error: "File metadata and record target are required" },
      { status: 400 },
    );
  }
  if (body.sizeBytes > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "Files must be 250 MB or smaller" },
      { status: 413 },
    );
  }
  if (!isAllowedAttachment(body.fileName, body.mimeType)) {
    return NextResponse.json(
      { error: "Only images, PDF, Word, and text documents are supported" },
      { status: 415 },
    );
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(body.entityType)) {
    return NextResponse.json({ error: "Invalid record type" }, { status: 400 });
  }
  if (body.entityType === "policy") {
    const permissions = await getUserPermissions(session.id);
    if (!permissions.includes("policies.manage"))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (
      body.mimeType !== "application/pdf" ||
      !body.fileName.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        { error: "Policy resources must be PDF files" },
        { status: 415 },
      );
    }
    const policy = await getPool().query(
      "SELECT id FROM policies_procedures WHERE id = $1 AND institution_id = $2",
      [body.entityId, session.institutionId],
    );
    if (!policy.rowCount)
      return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }
  if (body.entityType === "resident") {
    const authorizedIds = await getAuthorizedResidentIds(
      session.id,
      session.role,
    );
    if (authorizedIds && !authorizedIds.includes(body.entityId))
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (
      !(await getUserPermissions(session.id)).some((permission) =>
        ["residents.manage", "care_plans.manage"].includes(permission),
      )
    ) {
      return NextResponse.json(
        { error: "You are not authorized to upload resident documents" },
        { status: 403 },
      );
    }
  }
  if (body.entityType === "resident_note") {
    const permissions = await getUserPermissions(session.id);
    if (
      !permissions.includes("care_logs.create") &&
      !permissions.includes("care_logs.manage")
    )
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const authorizedIds = await getAuthorizedResidentIds(
      session.id,
      session.role,
    );
    const note = await getPool().query<{ resident_id: string }>(
      "SELECT resident_id FROM daily_care_logs WHERE id = $1",
      [body.entityId],
    );
    if (
      !note.rows[0] ||
      (authorizedIds && !authorizedIds.includes(note.rows[0].resident_id))
    )
      return NextResponse.json(
        { error: "Resident note not found" },
        { status: 404 },
      );
  }

  try {
    const storage = getStorageConfig();
    const safeName = body.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `${body.entityType}/${body.entityId}/${crypto.randomUUID()}-${safeName}`;
    const command = new PutObjectCommand({
      Bucket: storage.bucket,
      Key: objectKey,
      ContentType: body.mimeType,
      ContentLength: body.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(storage.client, command, {
      expiresIn: 900,
    });
    const publicUrl = storage.publicUrl
      ? `${storage.publicUrl}/${objectKey}`
      : null;
    const document = await getPool().query<{ id: string }>(
      `INSERT INTO documents (
        entity_type, entity_id, file_name, mime_type, size_bytes,
        storage_provider, bucket_name, object_key, public_url, uploaded_by, category, expires_on
      ) VALUES ($1, $2, $3, $4, $5, 'r2', $6, $7, $8, $9, $10, NULLIF($11, '')::date)
      RETURNING id`,
      [
        body.entityType,
        body.entityId,
        body.fileName,
        body.mimeType,
        body.sizeBytes,
        storage.bucket,
        objectKey,
        publicUrl,
        session.id,
        body.category || "supporting_record",
        body.expiresOn || "",
      ],
    );
    return NextResponse.json({
      documentId: document.rows[0].id,
      uploadUrl,
      objectKey,
    });
  } catch (error) {
    console.error("File presign failed", error);
    return NextResponse.json(
      { error: "File storage is not configured or available" },
      { status: 503 },
    );
  }
}
