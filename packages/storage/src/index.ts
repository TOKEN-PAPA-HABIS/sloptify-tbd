import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  NotFound,
  NoSuchKey,
  PutBucketCorsCommand,
  PutBucketLifecycleConfigurationCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type StorageConfig = {
  /** Where the app reaches the storage server. */
  S3_ENDPOINT: string;
  /** Where the browser reaches it. A signed link is only valid for the host it was signed for. */
  S3_PUBLIC_ENDPOINT: string;
  S3_REGION: string;
  S3_BUCKET: string;
  S3_ACCESS_KEY_ID: string;
  S3_SECRET_ACCESS_KEY: string;
};

/** Objects whose key starts with this are deleted by the storage server after about a day. */
export const TEMPORARY_PREFIX = "tmp/";

const UPLOAD_SECONDS = 10 * 60;
const DOWNLOAD_SECONDS = 60 * 60;

export type SignedUpload = {
  url: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: Date;
};

/** Private files, addressed by key. The database stores keys, never links (ADR 0013). */
export type Storage = {
  /** A link that accepts one file of exactly this type and size. */
  signUpload(key: string, file: { mime: string; sizeBytes: number }): Promise<SignedUpload>;
  /** A link to view the file, valid for 30 to 60 minutes. */
  signDownload(key: string): Promise<string>;
  /** In bytes; null when there is no such file. */
  size(key: string): Promise<number | null>;
  /** Null when there is no such file. */
  read(key: string): Promise<Uint8Array | null>;
  write(key: string, bytes: Uint8Array, mime: string): Promise<void>;
  /** Deleting a file that does not exist is fine. */
  delete(...keys: string[]): Promise<void>;
};

function createClient(config: StorageConfig, endpoint: string) {
  return new S3Client({
    endpoint,
    region: config.S3_REGION,
    forcePathStyle: true,
    // The default adds checksums that make browser uploads fail (ADR 0013).
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY,
    },
  });
}

export function createStorage(config: StorageConfig): Storage {
  const client = createClient(config, config.S3_ENDPOINT);
  const publicClient = createClient(config, config.S3_PUBLIC_ENDPOINT);
  const Bucket = config.S3_BUCKET;

  return {
    async signUpload(Key, { mime, sizeBytes }) {
      const command = new PutObjectCommand({
        Bucket,
        Key,
        ContentType: mime,
        ContentLength: sizeBytes,
      });
      const url = await getSignedUrl(publicClient, command, {
        expiresIn: UPLOAD_SECONDS,
        // Part of the signature, so the server refuses any other type or size.
        signableHeaders: new Set(["host", "content-type", "content-length"]),
      });
      return {
        url,
        method: "PUT",
        // The browser sets content-length itself.
        headers: { "content-type": mime },
        expiresAt: new Date(Date.now() + UPLOAD_SECONDS * 1000),
      };
    },

    signDownload(Key) {
      // The same link for half an hour. A page that polls would otherwise load every image again.
      const window = (DOWNLOAD_SECONDS * 1000) / 2;
      return getSignedUrl(publicClient, new GetObjectCommand({ Bucket, Key }), {
        expiresIn: DOWNLOAD_SECONDS,
        signingDate: new Date(Math.floor(Date.now() / window) * window),
      });
    },

    async size(Key) {
      try {
        const { ContentLength } = await client.send(new HeadObjectCommand({ Bucket, Key }));
        return ContentLength ?? 0;
      } catch (error) {
        if (error instanceof NotFound) return null;
        throw error;
      }
    },

    async read(Key) {
      try {
        const { Body } = await client.send(new GetObjectCommand({ Bucket, Key }));
        return (await Body?.transformToByteArray()) ?? new Uint8Array();
      } catch (error) {
        if (error instanceof NoSuchKey) return null;
        throw error;
      }
    },

    async write(Key, Body, ContentType) {
      await client.send(
        // Files never change under the same key, so the browser may keep them while the link lasts.
        new PutObjectCommand({
          Bucket,
          Key,
          Body,
          ContentType,
          CacheControl: `private, max-age=${DOWNLOAD_SECONDS}, immutable`,
        }),
      );
    },

    async delete(...keys) {
      if (keys.length === 0) return;
      const Objects = keys.map((Key) => ({ Key }));
      const { Errors } = await client.send(
        new DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }),
      );
      const failed = Errors?.filter((error) => error.Code !== "NoSuchKey") ?? [];
      if (failed.length > 0) {
        throw new Error(
          `Could not delete ${failed.map((error) => `${error.Key} (${error.Code})`).join(", ")}`,
        );
      }
    },
  };
}

/** Creates the private bucket and its rules. Safe to run again, e.g. after changing the origin. */
export async function setUpBucket(config: StorageConfig, allowedOrigin: string) {
  const client = createClient(config, config.S3_ENDPOINT);
  const Bucket = config.S3_BUCKET;
  try {
    await client.send(new HeadBucketCommand({ Bucket }));
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
    await client.send(new CreateBucketCommand({ Bucket }));
  }
  await client.send(
    new PutBucketCorsCommand({
      Bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: [allowedOrigin],
            AllowedMethods: ["GET", "PUT"],
            AllowedHeaders: ["content-type"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );
  await client.send(
    new PutBucketLifecycleConfigurationCommand({
      Bucket,
      LifecycleConfiguration: {
        Rules: [
          {
            ID: "expire-temporary-files",
            Status: "Enabled",
            Filter: { Prefix: TEMPORARY_PREFIX },
            Expiration: { Days: 1 },
          },
        ],
      },
    }),
  );
}
