import type { Database } from "@visora/db";
import { user } from "@visora/db/schema/auth";
import { brand, media } from "@visora/db/schema/brand";
import { createTestDatabase } from "@visora/db/testing";
import type { StoredImage } from "@visora/imaging";
import { createMemoryStorage } from "@visora/storage/memory";
import { afterAll, beforeAll, expect, test } from "bun:test";

import { createCutouts } from "../src/cutout";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.drop());

const made: StoredImage = {
  bytes: new Uint8Array([7]),
  mime: "image/webp",
  extension: "webp",
  width: 300,
  height: 500,
};

/** A product photo, and a stand-in for the model that counts how often it is asked. */
async function newPhoto(answer: StoredImage | null = made) {
  const userId = crypto.randomUUID();
  await db.insert(user).values({ id: userId, name: "Seller", email: `${userId}@example.com` });
  const [seller] = await db
    .insert(brand)
    .values({
      ownerUserId: userId,
      name: "Kopi Senja",
      category: "food_drink",
      city: "Bogor",
      mainCustomer: "Mahasiswa",
    })
    .returning();
  const file = { mime: "image/jpeg", width: 900, height: 1200, sizeBytes: 1 };
  const [photo] = await db
    .insert(media)
    .values({ ...file, brandId: seller!.id, kind: "product_photo", storageKey: `${userId}.jpg` })
    .returning();

  const storage = createMemoryStorage();
  await storage.write(photo!.storageKey, new Uint8Array([1]), "image/jpeg");
  const asked: Uint8Array[] = [];
  const findCutout = createCutouts({
    db,
    storage,
    cutOut: async (bytes) => {
      asked.push(bytes);
      return answer;
    },
  });
  return { id: photo!.id, storage, asked, findCutout };
}

test("a photo is cut out once, and the result is kept with its own size", async () => {
  const { id, storage, asked, findCutout } = await newPhoto();
  const first = await findCutout(id);
  expect(first).toMatchObject({ width: 300, height: 500 });
  expect(await storage.read(first!.storageKey)).toEqual(made.bytes);

  expect(await findCutout(id)).toEqual(first);
  expect(asked).toHaveLength(1);
});

test("a photo in which nothing stands out has no cut-out", async () => {
  const { id, findCutout } = await newPhoto(null);
  expect(await findCutout(id)).toBeNull();
  const row = await db.query.media.findFirst({ where: { id } });
  expect(row!.cutoutKey).toBeNull();
});

test("a lost file or an unknown photo is an error, not a photo without a product", async () => {
  const { id, storage, findCutout } = await newPhoto();
  storage.files.clear();
  await expect(findCutout(id)).rejects.toThrow("is gone");
  await expect(findCutout(crypto.randomUUID())).rejects.toThrow("no such product photo");
});
