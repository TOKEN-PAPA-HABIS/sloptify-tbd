import type { Database } from "@visora/db";
import { user } from "@visora/db/schema/auth";
import { brand, media } from "@visora/db/schema/brand";
import { createTestDatabase } from "@visora/db/testing";
import { createMemoryStorage } from "@visora/storage/memory";
import { MockLanguageModelV4 } from "ai/test";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import sharp from "sharp";

import { createPhotoCheck } from "../src/photo-check";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.drop());

const good = {
  product: "Iced coffee",
  clearProduct: true,
  bodyPart: false,
  cutOff: false,
  sharpness: "soft",
  light: "dim",
  cutoutFlaws: "A faint smudge beside the glass",
  cutout: "small_flaws",
};
const picture = (color: string) =>
  sharp({ create: { width: 90, height: 120, channels: 3, background: color } })
    .jpeg()
    .toBuffer();

type Scene = {
  /** What the model finds, or the error of the provider. */
  findings?: Partial<Record<keyof typeof good, unknown>> | Error;
  color?: string;
  cutOut?: boolean;
};

/** An uploaded product photo, with stand-ins for the cut-out and the model. */
async function newPhoto({ findings = {}, color = "#E8D8C8", cutOut = true }: Scene = {}) {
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
  const [photo] = await db
    .insert(media)
    .values({
      brandId: seller!.id,
      kind: "product_photo",
      storageKey: `${userId}.jpg`,
      mime: "image/jpeg",
      width: 90,
      height: 120,
      sizeBytes: 1,
    })
    .returning();
  const { id, storageKey } = photo!;

  const storage = createMemoryStorage();
  await storage.write(storageKey, await picture(color), "image/jpeg");
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      if (findings instanceof Error) throw findings;
      return {
        content: [{ type: "text", text: JSON.stringify({ ...good, ...findings }) }],
        finishReason: { unified: "stop", raw: "end_turn" },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      };
    },
  });
  const photos = createPhotoCheck({
    db,
    storage,
    model,
    log: { info: () => {}, error: () => {} },
    findCutout: async () => {
      if (!cutOut) return null;
      const cutout = { storageKey: `${id}.webp`, width: 90, height: 120 };
      await storage.write(cutout.storageKey, await picture(color), "image/webp");
      await db
        .update(media)
        .set({ cutoutKey: cutout.storageKey, cutoutWidth: 90, cutoutHeight: 120 })
        .where(eq(media.id, id));
      return cutout;
    },
  });
  return {
    id,
    model,
    check: () => photos.check(id, new AbortController().signal),
    giveUp: () => photos.giveUp(id),
    problems: async () => (await db.query.media.findFirst({ where: { id } }))?.photoProblems,
  };
}

test("a photo with small flaws passes, and is looked at once", async () => {
  const { model, check, problems } = await newPhoto();
  expect(await problems()).toBeNull();
  await check();
  await check();
  expect(await problems()).toEqual([]);
  expect(model.doGenerateCalls).toHaveLength(1);
  // The photo and its cut-out.
  const files = model.doGenerateCalls[0]!.prompt.flatMap(({ content }) =>
    typeof content === "string" ? [] : content.filter((part) => part.type === "file"),
  );
  expect(files).toHaveLength(2);
});

test("every problem of a photo is a reason to reject it", async () => {
  const held = await newPhoto({ findings: { bodyPart: true, cutout: "spoiled" } });
  await held.check();
  expect(await held.problems()).toEqual(["hand", "bad_cutout"]);

  const poor = await newPhoto({
    findings: { clearProduct: false, cutOff: true, sharpness: "blurry", light: "too_dark" },
  });
  await poor.check();
  expect(await poor.problems()).toEqual(["no_product", "cut_off", "blurry", "too_dark"]);
});

test("a dark photo and one without a product cost no model call", async () => {
  const dark = await newPhoto({ color: "#181410" });
  await dark.check();
  expect(await dark.problems()).toEqual(["too_dark"]);

  const empty = await newPhoto({ cutOut: false });
  await empty.check();
  expect(await empty.problems()).toEqual(["no_product"]);

  expect([...dark.model.doGenerateCalls, ...empty.model.doGenerateCalls]).toEqual([]);
});

test("when the model cannot be reached, a photo that was cut out passes", async () => {
  const { check, giveUp, problems } = await newPhoto({ findings: new Error("no credit") });
  await expect(check()).rejects.toThrow("no credit");
  expect(await problems()).toBeNull();
  await giveUp();
  expect(await problems()).toEqual([]);

  const uncut = await newPhoto();
  await uncut.giveUp();
  expect(await uncut.problems()).toEqual(["bad_cutout"]);
});

test("a deleted photo is no error", async () => {
  const { id, check, giveUp } = await newPhoto();
  await db.delete(media).where(eq(media.id, id));
  await check();
  await giveUp();
});
