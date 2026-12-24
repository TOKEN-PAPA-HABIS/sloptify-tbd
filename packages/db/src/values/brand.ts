import { fontIdSchema } from "@visora/fonts";
import { z } from "zod";

// Shapes of the values stored by schema/brand.ts. Keep Drizzle out of this folder: forms in the
// browser use these schemas too, through @visora/api/contracts.

export const brandCategories = [
  "food_drink",
  "fashion",
  "beauty",
  "crafts",
  "services",
  "other",
] as const;
export const brandCategorySchema = z.enum(brandCategories);
export type BrandCategory = z.infer<typeof brandCategorySchema>;

export const brandProfileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: brandCategorySchema,
  city: z.string().trim().min(1).max(80),
  /** Who buys from the brand, in the seller's own words. */
  mainCustomer: z.string().trim().min(1).max(200),
});
export type BrandProfile = z.infer<typeof brandProfileSchema>;

export const mediaKinds = [
  /** The file the seller uploaded and the agent reads. A brand has one. */
  "logo",
  /** A logo made or uploaded for one background only. */
  "logo_variant",
  "product_photo",
  "place_photo",
  "past_post",
  "asset_render",
] as const;
export const mediaKindSchema = z.enum(mediaKinds);
export type MediaKind = z.infer<typeof mediaKindSchema>;

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .toUpperCase();

export const paletteColorSchema = z.object({
  hex: hexColorSchema,
  name: z.string().trim().min(1).max(40),
  /** Percentage of the brand's files this colour covers; null for a colour that is not in them. */
  share: z.number().min(0).max(100).nullable(),
});
export type PaletteColor = z.infer<typeof paletteColorSchema>;

/** The roles in display order. Layouts and the Brand check look a colour up by its role. */
export const paletteRoles = [
  "mainBackground",
  "secondaryBackground",
  "accent",
  "headingOnDark",
  "lightBackground",
] as const;
export const paletteRoleSchema = z.enum(paletteRoles);
export type PaletteRole = z.infer<typeof paletteRoleSchema>;

/** One colour per role; a record with enum keys requires every key. */
export const paletteSchema = z.record(paletteRoleSchema, paletteColorSchema);
export type Palette = z.infer<typeof paletteSchema>;

/** A colour found in the brand's files. */
export const measuredColorSchema = paletteColorSchema.pick({ hex: true }).extend({
  /** Percentage of the brand's files this colour covers. */
  share: z.number().min(0).max(100),
});
export type MeasuredColor = z.infer<typeof measuredColorSchema>;

/** The colours someone chose, before the server adds each `share`. */
export const paletteInputSchema = z.record(
  paletteRoleSchema,
  paletteColorSchema.omit({ share: true }),
);
export type PaletteInput = z.infer<typeof paletteInputSchema>;

/** A `share` belongs to the colour, not to its role, so swapping two colours keeps both numbers. */
export function withShares(input: PaletteInput, measured: MeasuredColor[]): Palette {
  const color = (role: PaletteRole) => {
    const { hex, name } = input[role];
    return { hex, name, share: measured.find((found) => found.hex === hex)?.share ?? null };
  };
  return {
    mainBackground: color("mainBackground"),
    secondaryBackground: color("secondaryBackground"),
    accent: color("accent"),
    headingOnDark: color("headingOnDark"),
    lightBackground: color("lightBackground"),
  };
}

/** A font is null while a proposed kit still needs the user to choose it. */
export const brandFontsSchema = z.object({
  heading: fontIdSchema.nullable(),
  body: fontIdSchema.nullable(),
});
export type BrandFonts = z.infer<typeof brandFontsSchema>;

const toneTextSchema = z.string().trim().min(1).max(200);

export const brandToneSchema = z.object({
  /** e.g. "Hangat, santai, akrab" */
  tone: toneTextSchema,
  /** How the brand addresses its customers, e.g. "kamu, bukan Anda". */
  address: toneTextSchema,
  /** How often and where emoji are used, e.g. "1–2 per caption, tidak di judul". */
  emoji: toneTextSchema,
  avoid: z.array(toneTextSchema).max(10),
});
export type BrandTone = z.infer<typeof brandToneSchema>;

export const brandKitStatuses = ["proposed", "approved", "rejected"] as const;
export const brandKitStatusSchema = z.enum(brandKitStatuses);

export const brandKitSources = ["agent", "user"] as const;
export const brandKitSourceSchema = z.enum(brandKitSources);
