import {
  brandFontsSchema,
  brandProfileSchema,
  paletteColorSchema,
  paletteRoleSchema,
} from "@visora/db/values/brand";
import { z } from "zod";

export * from "@visora/db/values/brand";

export const brandSchema = brandProfileSchema.extend({ id: z.uuid() });
export type Brand = z.infer<typeof brandSchema>;

/** Fonts of an approved **Brand kit**: both are chosen. */
export const completeFontsSchema = z.object({
  heading: brandFontsSchema.shape.heading.unwrap(),
  body: brandFontsSchema.shape.body.unwrap(),
});

/** The user sets no `share`: the server keeps it while the hex is the same and clears it when it changes. */
export const paletteInputSchema = z.record(
  paletteRoleSchema,
  paletteColorSchema.omit({ share: true }),
);
export type PaletteInput = z.infer<typeof paletteInputSchema>;
