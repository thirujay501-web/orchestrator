import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function getR2Client() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) throw new Error("Cloudflare R2 credentials are not configured.");
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export async function createR2UploadUrl(input: { key: string; contentType: string; expiresInSeconds?: number }) {
  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket) throw new Error("R2_BUCKET_NAME is not configured.");
  if (input.key.startsWith("/") || input.key.includes("..")) throw new Error("Invalid object key.");
  const command = new PutObjectCommand({ Bucket: bucket, Key: input.key, ContentType: input.contentType });
  return getSignedUrl(getR2Client(), command, { expiresIn: Math.min(Math.max(input.expiresInSeconds ?? 300, 60), 900) });
}
