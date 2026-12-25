import type { Database } from "@visora/db";
import { brand, media } from "@visora/db/schema/brand";
import { readUpload } from "@visora/imaging";
import { type Storage, TEMPORARY_PREFIX } from "@visora/storage";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";

import { mediaKindSchema } from "../contracts/brand";
import { pickErrors } from "../contracts/errors";
import {
  MAX_PAST_POSTS,
  MAX_PRODUCT_PHOTOS,
  MAX_UPLOAD_BYTES,
  type MediaFile,
  type UploadKind,
  mediaFileSchema,
  uploadKindSchema,
  uploadRequestSchema,
  uploadTargetSchema,
  uploadTypes,
} from "../contracts/media";
import { protectedProcedure } from "../index";
import { FOREIGN_KEY_VIOLATION, hasDatabaseCode } from "../database-error";
import { findBrand } from "./brand";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** An unfinished upload. `id` becomes the id of the **Media** row, so completing twice finds it. */
type Upload = { kind: UploadKind; id: string };

const uploadIdSchema = z.tuple([uploadKindSchema, z.uuid()]);

function parseUploadId(uploadId: string): Upload | null {
  const parsed = uploadIdSchema.safeParse(uploadId.split(":"));
  return parsed.success ? { kind: parsed.data[0], id: parsed.data[1] } : null;
}

/** The most files of a kind that a **Brand** can have, and the error for one more. */
const limits = {
  past_post: { max: MAX_PAST_POSTS, code: "TOO_MANY_PAST_POSTS" },
  product_photo: { max: MAX_PRODUCT_PHOTOS, code: "TOO_MANY_PRODUCT_PHOTOS" },
} as const;

/** The limit the brand has reached, or null when one more file of this kind fits. */
async function reachedLimit(db: Pick<Database, "select">, brandId: string, kind: UploadKind) {
  if (!(kind in limits)) return null;
  const limit = limits[kind as keyof typeof limits];
  return (await countMedia(db, brandId, kind)) >= limit.max ? limit.code : null;
}

/** Holds the brand's id, so an upload can only be completed by the brand that requested it. */
const temporaryKey = (brandId: string, { kind, id }: Upload) =>
  `${TEMPORARY_PREFIX}${brandId}/${kind}/${id}`;

export async function countMedia(
  db: Pick<Database, "select">,
  brandId: string,
  kind: UploadKind,
): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(media)
    .where(and(eq(media.brandId, brandId), eq(media.kind, kind)));
  return row!.count;
}

export async function toMediaFile(
  storage: Storage,
  row: typeof media.$inferSelect,
): Promise<MediaFile> {
  return { ...row, url: await storage.signDownload(row.storageKey) };
}

/** The **Media** is already correct at this point, so a file left behind is only worth a log line. */
export async function deleteFiles(storage: Storage, keys: (string | null)[]) {
  try {
    await storage.delete(...keys.filter((key) => key !== null));
  } catch (error) {
    console.error("[media] files left in storage:", error);
  }
}

/**
 * Removes the brand's current logo to make room for a new one, and returns the files to delete. A
 * logo that a **Brand kit** version uses stays, as a `logo_variant`: a brand has one `logo`.
 */
async function retireLogo(tx: Transaction, brandId: string) {
  const logos = await tx.query.media.findMany({
    where: { brandId, kind: "logo" },
    extras: {
      used: (table, { sql }) =>
        sql<boolean>`exists (select 1 from brand_kit where ${table.id} in (logo_on_dark_media_id, logo_on_light_media_id))`,
    },
  });
  const files: string[] = [];
  for (const logo of logos) {
    if (logo.used) {
      await tx.update(media).set({ kind: "logo_variant" }).where(eq(media.id, logo.id));
    } else {
      await tx.delete(media).where(eq(media.id, logo.id));
      files.push(logo.storageKey);
    }
  }
  return files;
}

export const mediaRouter = {
  /** Step 1 of an upload: where the browser sends the file. */
  requestUpload: protectedProcedure
    .errors(
      pickErrors(
        "BRAND_REQUIRED",
        "FILE_TOO_BIG",
        "UNSUPPORTED_FILE",
        "TOO_MANY_PAST_POSTS",
        "TOO_MANY_PRODUCT_PHOTOS",
      ),
    )
    .input(uploadRequestSchema)
    .output(uploadTargetSchema)
    .handler(async ({ input, context, errors }) => {
      const { kind, mime, sizeBytes } = input;
      const owner = await findBrand(context);
      if (!owner) throw errors.BRAND_REQUIRED();
      if (sizeBytes > MAX_UPLOAD_BYTES) throw errors.FILE_TOO_BIG();
      if (!uploadTypes[kind].includes(mime)) throw errors.UNSUPPORTED_FILE();
      const reached = await reachedLimit(context.db, owner.id, kind);
      if (reached) throw errors[reached]();
      const upload = { kind, id: crypto.randomUUID() };
      const target = await context.storage.signUpload(temporaryKey(owner.id, upload), {
        mime,
        sizeBytes,
      });
      return { uploadId: `${upload.kind}:${upload.id}`, ...target };
    }),

  /**
   * Step 2: checks the uploaded file and adds it to **Media**. A new `logo` replaces the old one, and
   * a `product_photo` goes to the worker for its **Photo check**. Calling it again for the same upload
   * returns the same file.
   */
  completeUpload: protectedProcedure
    .errors(
      pickErrors(
        "UPLOAD_NOT_FOUND",
        "FILE_TOO_BIG",
        "UNSUPPORTED_FILE",
        "TOO_MANY_PAST_POSTS",
        "TOO_MANY_PRODUCT_PHOTOS",
      ),
    )
    .input(z.object({ uploadId: z.string().max(200) }))
    .output(mediaFileSchema)
    .handler(async ({ input, context, errors }) => {
      const { db, storage } = context;
      const upload = parseUploadId(input.uploadId);
      const owner = await findBrand(context);
      if (!upload || !owner) throw errors.UPLOAD_NOT_FOUND();
      const { kind, id } = upload;
      const uploadKey = temporaryKey(owner.id, upload);

      const size = await storage.size(uploadKey);
      if (size !== null && size > MAX_UPLOAD_BYTES) {
        await deleteFiles(storage, [uploadKey]);
        throw errors.FILE_TOO_BIG();
      }
      const bytes = size === null ? null : await storage.read(uploadKey);
      if (!bytes) {
        const completed = await db.query.media.findFirst({ where: { id, brandId: owner.id } });
        if (!completed) throw errors.UPLOAD_NOT_FOUND();
        return toMediaFile(storage, completed);
      }

      const image = await readUpload(bytes, uploadTypes[kind]);
      if (!image) {
        await deleteFiles(storage, [uploadKey]);
        throw errors.UNSUPPORTED_FILE();
      }
      const storageKey = `brands/${owner.id}/${kind}/${id}.${image.extension}`;
      await storage.write(storageKey, image.bytes, image.mime);

      const result = await db.transaction(async (tx) => {
        // Uploads of one brand finish one by one, so the limits below hold.
        await tx.select().from(brand).where(eq(brand.id, owner.id)).for("update");
        const completed = await tx.query.media.findFirst({ where: { id, brandId: owner.id } });
        if (completed) return { file: completed, obsolete: [] };

        const reached = await reachedLimit(tx, owner.id, kind);
        if (reached) return { reached, obsolete: [storageKey] };
        const obsolete = kind === "logo" ? await retireLogo(tx, owner.id) : [];
        const [file] = await tx
          .insert(media)
          .values({
            id,
            brandId: owner.id,
            kind,
            storageKey,
            mime: image.mime,
            width: image.width,
            height: image.height,
            sizeBytes: image.bytes.byteLength,
          })
          .returning();
        if (kind === "product_photo") await context.jobs.enqueuePhotoCheck(tx, id);
        return { file: file!, obsolete };
      });
      await deleteFiles(storage, [uploadKey, ...result.obsolete]);
      if (!result.file) throw errors[result.reached]();
      return toMediaFile(storage, result.file);
    }),

  /** The brand's files of one kind, oldest first. */
  list: protectedProcedure
    .input(z.object({ kind: mediaKindSchema }))
    .output(z.array(mediaFileSchema))
    .handler(async ({ input, context }) => {
      const rows = await context.db.query.media.findMany({
        where: { kind: input.kind, brand: { ownerUserId: context.session.user.id } },
        orderBy: { createdAt: "asc" },
      });
      return Promise.all(rows.map((row) => toMediaFile(context.storage, row)));
    }),

  remove: protectedProcedure
    .errors(pickErrors("MEDIA_NOT_FOUND", "MEDIA_IN_USE"))
    .input(z.object({ mediaId: z.uuid() }))
    .output(z.void())
    .handler(async ({ input, context, errors }) => {
      const owner = await findBrand(context);
      if (!owner) throw errors.MEDIA_NOT_FOUND();
      try {
        const [removed] = await context.db
          .delete(media)
          .where(and(eq(media.id, input.mediaId), eq(media.brandId, owner.id)))
          .returning();
        if (!removed) throw errors.MEDIA_NOT_FOUND();
        await deleteFiles(context.storage, [removed.storageKey, removed.cutoutKey]);
      } catch (error) {
        if (hasDatabaseCode(error, FOREIGN_KEY_VIOLATION)) throw errors.MEDIA_IN_USE();
        throw error;
      }
    }),
};
