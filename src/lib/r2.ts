// Server only. Never import this from a client component.
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const VIDEO_TYPES = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
} as const;

export type VideoType = keyof typeof VIDEO_TYPES;

export const maxUploadBytes = () => Number(process.env.MAX_UPLOAD_MB) * 1024 * 1024;

let client: S3Client | undefined;
function r2() {
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
    // Newer SDK versions add checksum headers that R2 rejects on presigned PUTs.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

const Bucket = () => process.env.R2_BUCKET!;

export const videoKey = (adId: string, versionId: string, type: VideoType) =>
  `videos/${adId}/${versionId}.${VIDEO_TYPES[type]}`;

/** The browser must send exactly the Content-Type that was signed. */
export const presignPut = (Key: string, ContentType: VideoType) =>
  getSignedUrl(r2(), new PutObjectCommand({ Bucket: Bucket(), Key, ContentType }), { expiresIn: 15 * 60 });

export const presignGet = (Key: string) =>
  getSignedUrl(r2(), new GetObjectCommand({ Bucket: Bucket(), Key }), { expiresIn: 60 * 60 });

/** Returns the object size, or null when it does not exist. */
export async function objectSize(Key: string): Promise<number | null> {
  try {
    const head = await r2().send(new HeadObjectCommand({ Bucket: Bucket(), Key }));
    return head.ContentLength ?? null;
  } catch (err) {
    if ((err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}

export async function deleteObjects(keys: string[]) {
  if (!keys.length) return;
  const result = await r2().send(
    new DeleteObjectsCommand({ Bucket: Bucket(), Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }),
  );
  if (result.Errors?.length) throw new Error(`R2 refused to delete ${result.Errors.length} object(s)`);
}
