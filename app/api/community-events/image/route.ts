import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getStorageConfig } from "@/lib/storage";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as {
    eventId?: string;
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
  };
  if (!body.eventId || !body.fileName || !body.mimeType || !body.sizeBytes)
    return NextResponse.json(
      { error: "Image metadata is required" },
      { status: 400 },
    );
  if (!allowedTypes.has(body.mimeType) || body.sizeBytes > MAX_IMAGE_SIZE)
    return NextResponse.json(
      { error: "Use a JPG, PNG, WEBP, or GIF image up to 10 MB" },
      { status: 415 },
    );
  const event = await getPool().query(
    "SELECT id FROM community_events WHERE id = $1 AND institution_id = $2",
    [body.eventId, session.institutionId],
  );
  if (!event.rowCount)
    return NextResponse.json(
      { error: "Community post not found" },
      { status: 404 },
    );
  try {
    const storage = getStorageConfig();
    const safeName = body.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `community-events/${session.institutionId}/${body.eventId}/${crypto.randomUUID()}-${safeName}`;
    const uploadUrl = await getSignedUrl(
      storage.client,
      new PutObjectCommand({
        Bucket: storage.bucket,
        Key: objectKey,
        ContentType: body.mimeType,
        ContentLength: body.sizeBytes,
      }),
      { expiresIn: 900 },
    );
    const image = await getPool().query<{ id: string }>(
      `INSERT INTO community_event_images (event_id, image_key, image_url, created_by, sort_order)
       VALUES ($1, $2, $3, $4, COALESCE((SELECT max(sort_order) + 1 FROM community_event_images WHERE event_id = $1), 0))
       RETURNING id`,
      [
        body.eventId,
        objectKey,
        storage.publicUrl ? `${storage.publicUrl}/${objectKey}` : "",
        session.id,
      ],
    );
    const imageId = image.rows[0].id;
    const imageUrl = storage.publicUrl
      ? `${storage.publicUrl}/${objectKey}`
      : `/api/community-events/image/${imageId}`;
    await getPool().query(
      "UPDATE community_event_images SET image_url = $1 WHERE id = $2",
      [imageUrl, imageId],
    );
    await getPool().query(
      `UPDATE community_events SET cover_image_key = COALESCE(cover_image_key, $1), cover_image_url = COALESCE(cover_image_url, $2), updated_by = $3, updated_at = now()
       WHERE id = $4 AND institution_id = $5`,
      [objectKey, imageUrl, session.id, body.eventId, session.institutionId],
    );
    return NextResponse.json({ uploadUrl, imageUrl, imageId });
  } catch (error) {
    console.error("Community image presign failed", error);
    return NextResponse.json(
      { error: "Image storage is not configured or available" },
      { status: 503 },
    );
  }
}
