import { S3Client } from "@aws-sdk/client-s3";

export const MAX_FILE_SIZE = 250 * 1024 * 1024;

function getEndpoint() {
  const raw = process.env.S3_API;
  if (!raw) throw new Error("S3_API is not configured");
  const endpoint = new URL(raw);
  endpoint.pathname = "";
  endpoint.search = "";
  endpoint.hash = "";
  return endpoint.toString().replace(/\/$/, "");
}

export function getStorageConfig() {
  const bucket = process.env.R2_BUCKET;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new Error("R2 storage credentials are not configured");
  }
  return {
    bucket,
    publicUrl: process.env.R2_PUBLIC_URL?.replace(/\/$/, ""),
    client: new S3Client({
      region: "auto",
      endpoint: getEndpoint(),
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}
