import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getStorageConfig } from "@/lib/storage";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGES_PER_POST = 5;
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
  const event = await getPool().query<{
    id: string;
    cover_image_url: string | null;
    gallery_count: number;
    has_cover_record: boolean;
  }>(
    `SELECT e.id, e.cover_image_url, COUNT(image.id)::int AS gallery_count,
            COALESCE(bool_or(image.image_url = e.cover_image_url), false) AS has_cover_record
     FROM community_events e
     LEFT JOIN community_event_images image ON image.event_id = e.id
     WHERE e.id = $1 AND e.institution_id = $2
     GROUP BY e.id`,
    [body.eventId, session.institutionId],
  );
  if (!event.rowCount)
    return NextResponse.json(
      { error: "Community post not found" },
      { status: 404 },
    );
  const currentImageCount =
    event.rows[0].gallery_count +
    (event.rows[0].cover_image_url && !event.rows[0].has_cover_record ? 1 : 0);
  if (currentImageCount >= MAX_IMAGES_PER_POST)
    return NextResponse.json(
      { error: `A blog post can have a maximum of ${MAX_IMAGES_PER_POST} images` },
      { status: 409 },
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

export async function DELETE(request: Request) {
    const session = await getSession();
    if (!session)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const imageId = new URL(request.url).searchParams.get("id");
    if (!imageId)
      return NextResponse.json({ error: "Image is required" }, { status: 400 });

    const image = await getPool().query<{
      image_key: string | null;
      event_id: string;
      cover_image_key: string | null;
    }>(
      `SELECT image.image_key, image.event_id, event.cover_image_key
       FROM community_event_images image
       JOIN community_events event ON event.id = image.event_id
       WHERE image.id = $1 AND event.institution_id = $2`,
      [imageId, session.institutionId],
    );
    if (!image.rowCount)
      return NextResponse.json({ error: "Image not found" }, { status: 404 });

    try {
      const { image_key: imageKey, event_id: eventId } = image.rows[0];
      if (imageKey) {
        const storage = getStorageConfig();
        await storage.client.send(
          new DeleteObjectCommand({ Bucket: storage.bucket, Key: imageKey }),
        );
      }
      await getPool().query("DELETE FROM community_event_images WHERE id = $1", [
        imageId,
      ]);
      if (imageKey && imageKey === image.rows[0].cover_image_key) {
        const nextImage = await getPool().query<{ image_key: string | null; image_url: string }>(
          `SELECT image_key, image_url FROM community_event_images
           WHERE event_id = $1 ORDER BY sort_order, created_at LIMIT 1`,
          [eventId],
        );
        await getPool().query(
          `UPDATE community_events
           SET cover_image_key = $1, cover_image_url = $2, updated_at = now()
           WHERE id = $3 AND institution_id = $4`,
          [
            nextImage.rows[0]?.image_key ?? null,
            nextImage.rows[0]?.image_url ?? null,
            eventId,
            session.institutionId,
          ],
        );
      }
      return NextResponse.json({ ok: true });
    } catch (error) {
      console.error("Community image deletion failed", error);
      return NextResponse.json(
        { error: "Unable to delete image" },
        { status: 503 },
      );
    }
}
