import { afterAll, beforeAll, expect, setSystemTime, test } from "bun:test";
import { S3Client, DeleteBucketCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";

import { type StorageConfig, createStorage, setUpBucket } from "../src/index";

// Runs against the real server (`bun run storage:start`), because signing is what can go wrong.
const endpoint = process.env.TEST_S3_ENDPOINT ?? "http://localhost:9000";
const config: StorageConfig = {
  S3_ENDPOINT: endpoint,
  S3_PUBLIC_ENDPOINT: endpoint,
  S3_REGION: "us-east-1",
  S3_BUCKET: `test-${crypto.randomUUID()}`,
  S3_ACCESS_KEY_ID: "visora",
  S3_SECRET_ACCESS_KEY: "visora-local-secret",
};
const origin = "http://localhost:3001";
const storage = createStorage(config);
const bytes = new TextEncoder().encode("a small file");
const file = { mime: "image/png", sizeBytes: bytes.byteLength };

beforeAll(async () => {
  await setUpBucket(config, origin);
  await setUpBucket(config, origin); // Safe to run twice.
});
afterAll(async () => {
  const client = new S3Client({
    endpoint,
    region: config.S3_REGION,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY,
    },
  });
  const Bucket = config.S3_BUCKET;
  const { Contents = [] } = await client.send(new ListObjectsV2Command({ Bucket }));
  await storage.delete(...Contents.map((object) => object.Key!));
  await client.send(new DeleteBucketCommand({ Bucket }));
});

test("the browser uploads and views a file through signed links", async () => {
  const target = await storage.signUpload("a/upload", file);
  const sent = await fetch(target.url, {
    method: target.method,
    headers: { ...target.headers, origin },
    body: bytes,
  });
  expect(sent.status).toBe(200);
  expect(sent.headers.get("access-control-allow-origin")).toBe(origin);

  const viewed = await fetch(await storage.signDownload("a/upload"));
  expect(viewed.headers.get("content-type")).toBe("image/png");
  expect(await viewed.bytes()).toEqual(bytes);
});

test("an upload link accepts only the type and size it was made for", async () => {
  const { url } = await storage.signUpload("a/strict", file);
  const send = (body: Uint8Array<ArrayBuffer>, mime: string) =>
    fetch(url, { method: "PUT", headers: { "content-type": mime }, body });

  expect((await send(new Uint8Array(5000), file.mime)).status).toBe(403);
  expect((await send(bytes, "text/html")).status).toBe(403);
  expect(await storage.size("a/strict")).toBeNull();
});

test("a file is private: no link, no access, and links expire", async () => {
  await storage.write("a/private", bytes, "image/png");
  const link = await storage.signDownload("a/private");
  expect((await fetch(link.split("?")[0]!)).status).toBe(403);

  setSystemTime(new Date(Date.now() - 2 * 60 * 60 * 1000));
  const old = await storage.signDownload("a/private");
  setSystemTime();
  expect((await fetch(old)).status).toBe(403);
});

test("a view link stays the same for a while, so the browser can cache the image", async () => {
  setSystemTime(new Date("2026-12-23T10:01:00Z"));
  const first = await storage.signDownload("a/file");
  setSystemTime(new Date("2026-12-23T10:29:00Z"));
  expect(await storage.signDownload("a/file")).toBe(first);
  setSystemTime(new Date("2026-12-23T10:31:00Z"));
  expect(await storage.signDownload("a/file")).not.toBe(first);
  setSystemTime();
});

test("links use the public address", async () => {
  const outside = createStorage({ ...config, S3_PUBLIC_ENDPOINT: "https://files.example.com" });
  expect(await outside.signDownload("a/file")).toStartWith("https://files.example.com/");
  expect((await outside.signUpload("a/file", file)).url).toStartWith("https://files.example.com/");
});

test("the server reads, writes and deletes files", async () => {
  await storage.write("b/one", bytes, "image/png");
  expect(await storage.size("b/one")).toBe(bytes.byteLength);
  expect(await storage.read("b/one")).toEqual(bytes);

  await storage.delete("b/one", "b/never-existed");
  expect(await storage.size("b/one")).toBeNull();
  expect(await storage.read("b/one")).toBeNull();
});
