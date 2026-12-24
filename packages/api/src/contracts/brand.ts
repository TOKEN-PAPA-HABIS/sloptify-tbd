import { brandFontsSchema, brandProfileSchema } from "@visora/db/values/brand";
import { z } from "zod";

export * from "@visora/db/values/brand";

export const brandSchema = brandProfileSchema.extend({ id: z.uuid() });
export type Brand = z.infer<typeof brandSchema>;

/** Fonts of an approved **Brand kit**: both are chosen. */
export const completeFontsSchema = z.object({
  heading: brandFontsSchema.shape.heading.unwrap(),
  body: brandFontsSchema.shape.body.unwrap(),
});
