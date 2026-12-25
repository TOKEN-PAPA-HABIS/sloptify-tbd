import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import { media, product } from "@visora/db/schema/brand";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import type { Context } from "../context";
import { pickErrors } from "../contracts/errors";
import { type Product, productInputSchema, productSchema } from "../contracts/product";
import { FOREIGN_KEY_VIOLATION, UNIQUE_VIOLATION, hasDatabaseCode } from "../database-error";
import { protectedProcedure } from "../index";
import { deleteFiles } from "./media";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

function findProducts({ db, session }: { db: Database; session: Session }, id?: string) {
  return db.query.product.findMany({
    where: { ...(id && { id }), brand: { ownerUserId: session.user.id } },
    with: { photo: true },
    orderBy: { createdAt: "desc", id: "desc" },
  });
}
type Row = Awaited<ReturnType<typeof findProducts>>[number];

function checkOf({ photoProblems }: Row["photo"]): Product["photo"]["check"] {
  if (!photoProblems) return { status: "checking" };
  if (photoProblems.length === 0) return { status: "passed" };
  return { status: "rejected", problems: photoProblems };
}

async function toProduct({ storage }: Pick<Context, "storage">, row: Row): Promise<Product> {
  const { id, name, priceIdr, createdAt, photo } = row;
  return {
    id,
    name,
    priceIdr,
    createdAt,
    photo: {
      mediaId: photo.id,
      url: await storage.signDownload(photo.storageKey),
      width: photo.width,
      height: photo.height,
      check: checkOf(photo),
    },
  };
}

/** The user's own uploaded product photo, or undefined. */
function findPhoto(tx: Transaction, session: Session, mediaId: string) {
  return tx.query.media.findFirst({
    where: { id: mediaId, kind: "product_photo", brand: { ownerUserId: session.user.id } },
    columns: { brandId: true },
  });
}

/**
 * Removes a photo that lost its **Product**, and returns the files to delete. Only when it did not
 * pass its **Photo check**: a design may show one that did, so that stays in **Media**.
 */
async function dropUnusedPhoto(tx: Transaction, mediaId: string) {
  const [dropped] = await tx
    .delete(media)
    .where(and(eq(media.id, mediaId), sql`${media.photoProblems} is distinct from '[]'::jsonb`))
    .returning();
  return dropped ? [dropped.storageKey, dropped.cutoutKey] : [];
}

const withPhoto = protectedProcedure.errors(pickErrors("MEDIA_NOT_FOUND", "PHOTO_IN_USE"));
type PhotoErrors = Parameters<Parameters<typeof withPhoto.handler>[0]>[0]["errors"];

/** The database has the last word when two requests want or delete the same photo. */
function toPhotoError(error: unknown, errors: PhotoErrors) {
  if (hasDatabaseCode(error, UNIQUE_VIOLATION)) return errors.PHOTO_IN_USE();
  if (hasDatabaseCode(error, FOREIGN_KEY_VIOLATION)) return errors.MEDIA_NOT_FOUND();
  return error;
}

const productIdSchema = z.object({ productId: z.uuid() });

export const productRouter = {
  /** The brand's **Products**, newest first. Poll it while a photo is `checking`. */
  list: protectedProcedure.output(z.array(productSchema)).handler(async ({ context }) => {
    const rows = await findProducts(context);
    return Promise.all(rows.map((row) => toProduct(context, row)));
  }),

  /** Upload the photo first, through `media.requestUpload` with the kind `product_photo`. */
  create: withPhoto
    .input(productInputSchema)
    .output(productSchema)
    .handler(async ({ input, context, errors }) => {
      const created = await context.db
        .transaction(async (tx) => {
          const photo = await findPhoto(tx, context.session, input.photoMediaId);
          if (!photo) throw errors.MEDIA_NOT_FOUND();
          const [row] = await tx
            .insert(product)
            .values({ ...input, brandId: photo.brandId })
            .returning({ id: product.id });
          return row!;
        })
        .catch((error: unknown) => {
          throw toPhotoError(error, errors);
        });
      const [row] = await findProducts(context, created.id);
      return toProduct(context, row!);
    }),

  /** Changes only what is given. An old photo that passed its check stays in **Media**. */
  update: withPhoto
    .errors(pickErrors("PRODUCT_NOT_FOUND"))
    .input(productInputSchema.partial().extend(productIdSchema.shape))
    .output(productSchema)
    .handler(async ({ input: { productId, ...changes }, context, errors }) => {
      const files = await context.db
        .transaction(async (tx) => {
          const current = await tx.query.product.findFirst({
            where: { id: productId, brand: { ownerUserId: context.session.user.id } },
          });
          if (!current) throw errors.PRODUCT_NOT_FOUND();
          const { photoMediaId } = changes;
          if (photoMediaId && !(await findPhoto(tx, context.session, photoMediaId))) {
            throw errors.MEDIA_NOT_FOUND();
          }
          // `updatedAt` keeps an update without changes valid.
          await tx
            .update(product)
            .set({ ...changes, updatedAt: new Date() })
            .where(eq(product.id, productId));
          const replaced = photoMediaId && photoMediaId !== current.photoMediaId;
          return replaced ? dropUnusedPhoto(tx, current.photoMediaId) : [];
        })
        .catch((error: unknown) => {
          throw toPhotoError(error, errors);
        });
      await deleteFiles(context.storage, files);
      const [row] = await findProducts(context, productId);
      if (!row) throw errors.PRODUCT_NOT_FOUND();
      return toProduct(context, row);
    }),

  /** Removes the **Product**. **Plan items** that feature it stay, without a product. */
  remove: protectedProcedure
    .errors(pickErrors("PRODUCT_NOT_FOUND"))
    .input(productIdSchema)
    .output(z.void())
    .handler(async ({ input, context, errors }) => {
      const files = await context.db.transaction(async (tx) => {
        const [removed] = await tx
          .delete(product)
          .where(
            and(
              eq(product.id, input.productId),
              sql`${product.brandId} in (select id from brand where owner_user_id = ${context.session.user.id})`,
            ),
          )
          .returning();
        if (!removed) throw errors.PRODUCT_NOT_FOUND();
        return dropUnusedPhoto(tx, removed.photoMediaId);
      });
      await deleteFiles(context.storage, files);
    }),
};
