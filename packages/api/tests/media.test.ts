import type { Database } from "@visora/db";
import { brandKit } from "@visora/db/schema/brand";
import { createTestDatabase } from "@visora/db/testing";
import { createMemoryStorage } from "@visora/storage/memory";
import { afterAll, beforeAll, expect, test } from "bun:test";
import sharp from "sharp";

import type { UploadKind } from "../src/contracts/media";
import { signedInClient } from "./client";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
let png: Uint8Array;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
  png = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#E8833A" } })
    .png()
    .toBuffer();
});
afterAll(() => database.drop());

const svg = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"><circle cx="25" cy="25" r="20"/></svg>',
);

/** A user with a **Brand**, and helpers that do what the browser does. */
async function seller() {
  const storage = createMemoryStorage();
  const client = await signedInClient(db, { storage });
  const brand = await client.brand.save({
    name: "Kopi Senja",
    category: "food_drink",
    city: "Bogor",
    mainCustomer: "Mahasiswa",
  });
  const send = async (kind: UploadKind, bytes = png, mime = "image/png") => {
    const target = await client.media.requestUpload({ kind, mime, sizeBytes: bytes.byteLength });
    storage.upload(target.url, bytes, mime);
    return target.uploadId;
  };
  const upload = async (...file: Parameters<typeof send>) =>
    client.media.completeUpload({ uploadId: await send(...file) });
  return { client, storage, brandId: brand.id, send, upload };
}

/** A **Brand kit** version that uses the given logo on both backgrounds. */
async function addKit(brandId: string, logoId: string) {
  const color = { hex: "#2B1B12", name: "Espresso", share: null };
  await db.insert(brandKit).values({
    brandId,
    version: 1,
    source: "agent",
    palette: {
      mainBackground: color,
      secondaryBackground: color,
      accent: color,
      headingOnDark: color,
      lightBackground: color,
    },
    fonts: { heading: "fraunces", body: "inter" },
    tone: { tone: "Hangat", address: "kamu", emoji: "jarang", avoid: [] },
    logoOnDarkMediaId: logoId,
    logoOnLightMediaId: logoId,
  });
}

test("onboarding follows the uploaded files until the agent can read", async () => {
  const { client, upload } = await seller();
  expect(await client.brandKit.current()).toEqual({
    state: "upload",
    pastPostCount: 0,
    missing: ["logo", "past_posts"],
  });

  await upload("logo");
  for (let i = 0; i < 3; i++) await upload("past_post");

  expect(await client.brandKit.current()).toEqual({
    state: "upload",
    pastPostCount: 3,
    missing: [],
  });
});

test("an uploaded file appears in Media with a link, and only the final file is kept", async () => {
  const { client, storage, upload } = await seller();
  const file = await upload("past_post");

  expect(file).toMatchObject({ kind: "past_post", mime: "image/png", width: 60, height: 40 });
  expect(await client.media.list({ kind: "past_post" })).toEqual([file]);
  expect(await client.media.list({ kind: "logo" })).toEqual([]);
  expect([...storage.files.keys()].map((key) => `memory:${key}`)).toEqual([file.url]);
});

test("an SVG logo is stored as a PNG, and the SVG is gone", async () => {
  const { storage, upload } = await seller();
  const file = await upload("logo", svg, "image/svg+xml");

  expect(file).toMatchObject({ mime: "image/png", width: 2048, height: 1024 });
  expect([...storage.files.values()].map(({ mime }) => mime)).toEqual(["image/png"]);
});

test("a file is refused before the upload when its size or type is wrong", async () => {
  const { client } = await seller();
  const request = (kind: UploadKind, mime: string, sizeBytes = 1000) =>
    client.media.requestUpload({ kind, mime, sizeBytes });

  await expect(request("logo", "image/png", 10 * 1024 * 1024 + 1)).rejects.toMatchObject({
    code: "FILE_TOO_BIG",
  });
  await expect(request("logo", "application/pdf")).rejects.toMatchObject({
    code: "UNSUPPORTED_FILE",
  });
  await expect(request("past_post", "image/svg+xml")).rejects.toMatchObject({
    code: "UNSUPPORTED_FILE",
  });
});

test("a file that lied about its type or size is refused and deleted", async () => {
  const { client, storage, send } = await seller();
  const text = new TextEncoder().encode("not an image");

  for (const [kind, bytes, code] of [
    ["logo", text, "UNSUPPORTED_FILE"],
    ["past_post", svg, "UNSUPPORTED_FILE"],
    ["past_post", new Uint8Array(10 * 1024 * 1024 + 1), "FILE_TOO_BIG"],
  ] as const) {
    const { uploadId, url } = await client.media.requestUpload({
      kind,
      mime: "image/png",
      sizeBytes: 1000,
    });
    storage.upload(url, bytes);
    await expect(client.media.completeUpload({ uploadId })).rejects.toMatchObject({ code });
  }
  expect(storage.files.size).toBe(0);

  // The real type counts, so a PNG sent as a JPG is fine.
  const uploadId = await send("logo", png, "image/jpeg");
  expect(await client.media.completeUpload({ uploadId })).toMatchObject({ mime: "image/png" });
});

test("a brand has at most 10 past posts, also when uploads finish at the same time", async () => {
  const { client, storage, send } = await seller();
  const uploadIds = await Promise.all(Array.from({ length: 12 }, () => send("past_post")));
  const results = await Promise.allSettled(
    uploadIds.map((uploadId) => client.media.completeUpload({ uploadId })),
  );

  const refused = results.filter((result) => result.status === "rejected");
  expect(refused.map(({ reason }) => reason.code)).toEqual([
    "TOO_MANY_PAST_POSTS",
    "TOO_MANY_PAST_POSTS",
  ]);
  expect(await client.media.list({ kind: "past_post" })).toHaveLength(10);
  expect(storage.files.size).toBe(10);
  await expect(send("past_post")).rejects.toMatchObject({ code: "TOO_MANY_PAST_POSTS" });
});

test("completing an upload twice gives the same file", async () => {
  const { client, send } = await seller();
  const uploadId = await send("logo");

  const [first, second] = await Promise.all([
    client.media.completeUpload({ uploadId }),
    client.media.completeUpload({ uploadId }),
  ]);
  const third = await client.media.completeUpload({ uploadId });

  expect(second.id).toBe(first.id);
  expect(third.id).toBe(first.id);
  expect(await client.media.list({ kind: "logo" })).toHaveLength(1);
});

test("a new logo replaces the old one", async () => {
  const { client, storage, upload } = await seller();
  await upload("logo");
  const second = await upload("logo");

  expect(await client.media.list({ kind: "logo" })).toEqual([second]);
  expect(storage.files.size).toBe(1);
});

test("a logo that a brand kit uses stays when it is replaced, and cannot be removed", async () => {
  const { client, storage, brandId, upload } = await seller();
  const used = await upload("logo");
  await addKit(brandId, used.id);
  const next = await upload("logo");

  expect(await client.media.list({ kind: "logo" })).toEqual([next]);
  expect(await client.media.list({ kind: "logo_variant" })).toMatchObject([{ id: used.id }]);
  await expect(client.media.remove({ mediaId: used.id })).rejects.toMatchObject({
    code: "MEDIA_IN_USE",
  });
  expect(storage.files.size).toBe(2);
});

test("removing a file deletes the row and the file", async () => {
  const { client, storage, upload } = await seller();
  const file = await upload("past_post");
  await client.media.remove({ mediaId: file.id });

  expect(await client.media.list({ kind: "past_post" })).toEqual([]);
  expect(storage.files.size).toBe(0);
  await expect(client.media.remove({ mediaId: file.id })).rejects.toMatchObject({
    code: "MEDIA_NOT_FOUND",
  });
});

test("nobody completes, lists or removes another brand's files", async () => {
  const owner = await seller();
  const uploadId = await owner.send("logo");
  const file = await owner.upload("past_post");

  // Same bucket, other user.
  const other = await signedInClient(db, { storage: owner.storage });
  const attempts = async () => {
    await expect(other.media.completeUpload({ uploadId })).rejects.toMatchObject({
      code: "UPLOAD_NOT_FOUND",
    });
    await expect(other.media.remove({ mediaId: file.id })).rejects.toMatchObject({
      code: "MEDIA_NOT_FOUND",
    });
    expect(await other.media.list({ kind: "past_post" })).toEqual([]);
  };
  await attempts();
  await other.brand.save({ name: "B", category: "other", city: "B", mainCustomer: "B" });
  await attempts();

  await owner.client.media.completeUpload({ uploadId });
  await attempts();
});

test("an upload needs a brand and a file", async () => {
  const client = await signedInClient(db);
  await expect(
    client.media.requestUpload({ kind: "logo", mime: "image/png", sizeBytes: 10 }),
  ).rejects.toMatchObject({ code: "BRAND_REQUIRED" });

  const { client: owner } = await seller();
  const { uploadId } = await owner.media.requestUpload({
    kind: "logo",
    mime: "image/png",
    sizeBytes: 10,
  });
  for (const id of [uploadId, "logo:../../other", "asset_render:x", ""]) {
    await expect(owner.media.completeUpload({ uploadId: id })).rejects.toMatchObject({
      code: "UPLOAD_NOT_FOUND",
    });
  }
});
