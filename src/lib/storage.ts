import "server-only";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ConfigurationError } from "@/lib/db";

export const BUCKETS = { documents: "documents", recordings: "recordings" } as const;
export type Bucket = keyof typeof BUCKETS;

let client: S3Client | null = null;

function s3() {
  if (client) return client;
  const { STORAGE_ENDPOINT, STORAGE_REGION, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY } = process.env;
  if (!STORAGE_ENDPOINT || !STORAGE_ACCESS_KEY_ID || !STORAGE_SECRET_ACCESS_KEY) {
    throw new ConfigurationError("File storage is not configured.");
  }
  client = new S3Client({
    endpoint: STORAGE_ENDPOINT,
    region: STORAGE_REGION ?? "eu-central-1",
    credentials: { accessKeyId: STORAGE_ACCESS_KEY_ID, secretAccessKey: STORAGE_SECRET_ACCESS_KEY },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return client;
}

/** Every object key is prefixed with the owner's user id. */
export function userKey(userId: string, ...parts: string[]) {
  return [userId, ...parts.map((p) => p.replace(/[^a-zA-Z0-9._-]/g, "_"))].join("/");
}

function assertOwned(userId: string, key: string) {
  if (!key.startsWith(`${userId}/`)) throw new Error("Storage key does not belong to this user.");
}

/** Short-lived URL the browser can PUT a file to directly. */
export async function signedUploadUrl(userId: string, bucket: Bucket, key: string, contentType: string, expiresIn = 600) {
  assertOwned(userId, key);
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: BUCKETS[bucket], Key: key, ContentType: contentType }), { expiresIn });
}

/** Short-lived URL for viewing a private object. */
export async function signedDownloadUrl(userId: string, bucket: Bucket, key: string, expiresIn = 300, downloadName?: string) {
  assertOwned(userId, key);
  return getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: BUCKETS[bucket],
      Key: key,
      ...(downloadName ? { ResponseContentDisposition: `attachment; filename="${downloadName.replace(/[^a-zA-Z0-9._ -]/g, "_")}"` } : {}),
    }),
    { expiresIn },
  );
}

/** Size in bytes of an uploaded object, or null when it does not exist. */
export async function objectSize(userId: string, bucket: Bucket, key: string): Promise<number | null> {
  assertOwned(userId, key);
  try {
    const res = await s3().send(new HeadObjectCommand({ Bucket: BUCKETS[bucket], Key: key }));
    return Number(res.ContentLength ?? 0);
  } catch (err) {
    const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404 || (err as Error).name === "NotFound") return null;
    throw err;
  }
}

export async function readObject(userId: string, bucket: Bucket, key: string): Promise<Uint8Array> {
  assertOwned(userId, key);
  const res = await s3().send(new GetObjectCommand({ Bucket: BUCKETS[bucket], Key: key }));
  return res.Body!.transformToByteArray();
}

export async function deleteObjects(userId: string, bucket: Bucket, keys: string[]) {
  const owned = keys.filter((k) => k.startsWith(`${userId}/`));
  for (let i = 0; i < owned.length; i += 1000) {
    await s3().send(
      new DeleteObjectsCommand({ Bucket: BUCKETS[bucket], Delete: { Objects: owned.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true } }),
    );
  }
}

/** Removes every object a user owns in both buckets. */
export async function deleteAllUserObjects(userId: string) {
  for (const bucket of Object.keys(BUCKETS) as Bucket[]) {
    let token: string | undefined;
    do {
      const page = await s3().send(new ListObjectsV2Command({ Bucket: BUCKETS[bucket], Prefix: `${userId}/`, ContinuationToken: token }));
      const keys = (page.Contents ?? []).map((o) => o.Key!).filter(Boolean);
      if (keys.length) await deleteObjects(userId, bucket, keys);
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
  }
}
