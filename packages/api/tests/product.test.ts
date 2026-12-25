import type { Database } from "@visora/db";
import { media } from "@visora/db/schema/brand";
import type { PhotoProblem } from "@visora/db/values/brand";
import { createTestDatabase } from "@visora/db/testing";
import { createMemoryStorage } from "@visora/storage/memory";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import sharp from "sharp";

import { MAX_PRODUCT_PHOTOS } from "../src/contracts/media";
import { noQueue, signedInClient } from "./client";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
let jpg: Uint8Array;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
  jpg = await sharp({ create: { width: 60, height: 80, channels: 3, background: "#E8833A" } })
    .jpeg()
    .toBuffer();
});
afterAll(() => database.drop());

/** A user with a **Brand**, and helpers that do what the browser and the worker do. */
async function seller() {
  const storage = createMemoryStorage();
  const queued: string[] = [];
  const client = await signedInClient(db, {
    storage,
    jobs: { ...noQueue, enqueuePhotoCheck: async (_, mediaId) => void queued.push(mediaId) },
  });
  await client.brand.save({
    name: "Kopi Senja",
    category: "food_drink",
    city: "Bogor",
    mainCustomer: "Mahasiswa",
  });
  const upload = async () => {
    const target = await client.media.requestUpload({
      kind: "product_photo",
      mime: "image/jpeg",
      sizeBytes: jpg.byteLength,
    });
    storage.upload(target.url, jpg, "image/jpeg");
    return (await client.media.completeUpload({ uploadId: target.uploadId })).id;
  };
  const checked = (mediaId: string, photoProblems: PhotoProblem[]) =>
    db.update(media).set({ photoProblems }).where(eq(media.id, mediaId));
  const photos = async () => (await client.media.list({ kind: "product_photo" })).map((f) => f.id);
  return { client, storage, queued, upload, checked, photos };
}

test("a product shows what the photo check found", async () => {
  const { client, queued, upload, checked } = await seller();
  const photoMediaId = await upload();
  expect(queued).toEqual([photoMediaId]);

  const product = await client.product.create({
    name: " Keripik Balado ",
    priceIdr: 15_000,
    photoMediaId,
  });
  expect(product).toMatchObject({
    name: "Keripik Balado",
    priceIdr: 15_000,
    photo: { mediaId: photoMediaId, width: 60, height: 80, check: { status: "checking" } },
  });

  await checked(photoMediaId, ["hand", "blurry"]);
  const [rejected] = await client.product.list();
  expect(rejected!.photo.check).toEqual({ status: "rejected", problems: ["hand", "blurry"] });
  await checked(photoMediaId, []);
  const [passed] = await client.product.list();
  expect(passed!.photo.check).toEqual({ status: "passed" });
});

test("a better photo replaces a rejected one, which is deleted", async () => {
  const { client, storage, upload, checked, photos } = await seller();
  const [bad, better, best] = [await upload(), await upload(), await upload()];
  const { id: productId } = await client.product.create({
    name: "Kopi Susu",
    priceIdr: null,
    photoMediaId: bad,
  });
  await checked(bad, ["too_dark"]);

  const changed = await client.product.update({ productId, photoMediaId: better });
  expect(changed).toMatchObject({ name: "Kopi Susu", priceIdr: null, photo: { mediaId: better } });
  expect(await photos()).toEqual([better, best]);
  expect(storage.files.size).toBe(2);

  // A design may show this one, so it stays.
  await checked(better, []);
  await client.product.update({ productId, photoMediaId: best, priceIdr: 18_000 });
  expect(await photos()).toEqual([better, best]);
  expect(await client.product.list()).toMatchObject([{ priceIdr: 18_000 }]);
  expect(await client.product.update({ productId })).toMatchObject({ name: "Kopi Susu" });

  await checked(best, []);
  await client.product.remove({ productId });
  expect(await client.product.list()).toEqual([]);
  expect(await photos()).toEqual([better, best]);
});

test("a photo that is replaced before it was checked is deleted", async () => {
  const { client, storage, upload, photos } = await seller();
  const [first, second] = [await upload(), await upload()];
  const { id: productId } = await client.product.create({
    name: "Kopi Susu",
    priceIdr: null,
    photoMediaId: first,
  });
  await client.product.update({ productId, photoMediaId: second });
  expect(await photos()).toEqual([second]);
  await client.product.remove({ productId });
  expect(storage.files.size).toBe(0);
});

test("a brand has a limited number of product photos", async () => {
  const { client, upload } = await seller();
  const id = await upload();
  const { id: _, ...row } = (await db.query.media.findFirst({ where: { id } }))!;
  await db.insert(media).values(Array.from({ length: MAX_PRODUCT_PHOTOS - 1 }, () => row));
  await expect(upload()).rejects.toMatchObject({ code: "TOO_MANY_PRODUCT_PHOTOS" });
  await client.media.remove({ mediaId: id });
  await upload();
});

test("a photo belongs to one product", async () => {
  const { client, upload } = await seller();
  const [first, second] = [await upload(), await upload()];
  const input = { name: "Kopi Susu", priceIdr: null };
  await client.product.create({ ...input, photoMediaId: first });
  const { id: productId } = await client.product.create({ ...input, photoMediaId: second });

  const inUse = { code: "PHOTO_IN_USE" };
  await expect(client.product.create({ ...input, photoMediaId: first })).rejects.toMatchObject(
    inUse,
  );
  await expect(client.product.update({ productId, photoMediaId: first })).rejects.toMatchObject(
    inUse,
  );
});

test("only the owner reaches a product and its photo", async () => {
  const owner = await seller();
  const photoMediaId = await owner.upload();
  const input = { name: "Kopi Susu", priceIdr: 18_000 };
  const { id: productId } = await owner.client.product.create({ ...input, photoMediaId });
  const free = await owner.upload();

  const { client } = await seller();
  expect(await client.product.list()).toEqual([]);
  const missing = { code: "PRODUCT_NOT_FOUND" };
  await expect(client.product.update({ productId, name: "x" })).rejects.toMatchObject(missing);
  await expect(client.product.remove({ productId })).rejects.toMatchObject(missing);
  await expect(client.product.create({ ...input, photoMediaId: free })).rejects.toMatchObject({
    code: "MEDIA_NOT_FOUND",
  });
  expect(await owner.client.product.list()).toHaveLength(1);
});

test("a price is whole rupiah", async () => {
  const { client, upload } = await seller();
  const photoMediaId = await upload();
  for (const priceIdr of [0, -5000, 1500.5, 2_000_000_000]) {
    await expect(
      client.product.create({ name: "Kopi", priceIdr, photoMediaId }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  }
});
