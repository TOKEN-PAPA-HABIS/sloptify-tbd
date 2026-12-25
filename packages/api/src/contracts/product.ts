import { photoProblemSchema } from "@visora/db/values/brand";
import { z } from "zod";

export { type PhotoProblem, photoProblems } from "@visora/db/values/brand";

/** The most a price can be, in rupiah: one billion. */
export const MAX_PRICE_IDR = 1_000_000_000;

export const productInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  /** Whole rupiah, or null when the seller gives no price. */
  priceIdr: z.int().positive().max(MAX_PRICE_IDR).nullable(),
  /** An uploaded `product_photo` that no other **Product** has. */
  photoMediaId: z.uuid(),
});
export type ProductInput = z.infer<typeof productInputSchema>;

export const productPhotoSchema = z.object({
  mediaId: z.uuid(),
  /** Short-lived; fetch the product again instead of storing it. */
  url: z.string(),
  width: z.int().positive(),
  height: z.int().positive(),
  /** The **Photo check**: `checking` takes a few seconds. Designs leave out a `rejected` photo. */
  check: z.discriminatedUnion("status", [
    z.object({ status: z.literal("checking") }),
    z.object({ status: z.literal("passed") }),
    z.object({ status: z.literal("rejected"), problems: z.array(photoProblemSchema).min(1) }),
  ]),
});

export const productSchema = productInputSchema.omit({ photoMediaId: true }).extend({
  id: z.uuid(),
  photo: productPhotoSchema,
  createdAt: z.date(),
});
export type Product = z.infer<typeof productSchema>;
