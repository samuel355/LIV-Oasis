import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getStorageConfig } from "@/lib/storage";

export async function GET(
  request: Request,
  { params }: { params: { id: string } },
) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await getPool().query<{
    image_key: string | null;
    image_url: string;
  }>(
    `SELECT image.image_key, image.image_url
     FROM community_event_images image
     JOIN community_events event ON event.id = image.event_id
     WHERE image.id = $1 AND event.institution_id = $2`,
    [params.id, session.institutionId],
  );
  const key = result.rows[0]?.image_key;
  if (!key)
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  try {
    const storage = getStorageConfig();
    const object = await storage.client.send(
      new GetObjectCommand({ Bucket: storage.bucket, Key: key }),
    );
    if (!object.Body)
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    return new NextResponse(await object.Body.transformToByteArray(), {
      headers: {
        "content-type": object.ContentType || "image/jpeg",
        "cache-control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Community image retrieval failed", error);
    return NextResponse.json(
      { error: "Unable to load image" },
      { status: 503 },
    );
  }
}
