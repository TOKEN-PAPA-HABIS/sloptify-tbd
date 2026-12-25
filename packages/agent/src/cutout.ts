import type { Database } from "@visora/db";
import { media } from "@visora/db/schema/brand";
import type { StoredImage } from "@visora/imaging";
import type { Storage } from "@visora/storage";
import { eq } from "drizzle-orm";

type CutoutDeps = {
  db: Database;
  storage: Storage;
  /** `cutOut` of `@visora/imaging/cutout`, which needs the model file. */
  cutOut: (photo: Uint8Array) => Promise<StoredImage | null>;
};

export type Cutout = { storageKey: string; width: number; height: number };

/**
 * Finds the cut-out of a product photo, and makes it the first time. Null when nothing in the photo
 * stands out. Create it once per process: it cuts out one photo at a time, for the memory that takes.
 */
export function createCutouts({ db, storage, cutOut }: CutoutDeps) {
  const making = new Map<string, Promise<Cutout | null>>();
  let last: Promise<unknown> = Promise.resolve();

  async function make(mediaId: string): Promise<Cutout | null> {
    const photo = await db.query.media.findFirst({
      where: { id: mediaId, kind: "product_photo" },
    });
    if (!photo) throw new Error("There is no such product photo");
    const saved = savedCutout(photo);
    if (saved) return saved;

    const bytes = await storage.read(photo.storageKey);
    if (!bytes) throw new Error(`The file of product photo ${mediaId} is gone`);
    const made = await cutOut(bytes);
    if (!made) return null;

    const storageKey = `brands/${photo.brandId}/cutout/${mediaId}.${made.extension}`;
    const { width, height } = made;
    await storage.write(storageKey, made.bytes, made.mime);
    const updated = await db
      .update(media)
      .set({ cutoutKey: storageKey, cutoutWidth: width, cutoutHeight: height })
      .where(eq(media.id, mediaId))
      .returning({ id: media.id });
    if (updated.length === 0) {
      await storage.delete(storageKey);
      throw new Error("The product photo was deleted");
    }
    return { storageKey, width, height };
  }

  return function findCutout(mediaId: string): Promise<Cutout | null> {
    const busy = making.get(mediaId);
    if (busy) return busy;
    const result = last.then(() => make(mediaId)).finally(() => making.delete(mediaId));
    making.set(mediaId, result);
    last = result.catch(() => undefined);
    return result;
  };
}

function savedCutout(photo: typeof media.$inferSelect): Cutout | null {
  const { cutoutKey, cutoutWidth, cutoutHeight } = photo;
  if (!cutoutKey || !cutoutWidth || !cutoutHeight) return null;
  return { storageKey: cutoutKey, width: cutoutWidth, height: cutoutHeight };
}
