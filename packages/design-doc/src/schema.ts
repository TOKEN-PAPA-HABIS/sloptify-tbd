import { z } from "zod";

// The format of one design. It is stored in `asset_version.design_doc`, drawn by the editor and the
// PNG renderer, and read by the Brand check. Saved designs must stay readable: when a change would
// break them, raise `version` and convert the old ones.

/** The colours of a **Brand kit**, in display order. A design stores the role, never the hex code. */
export const paletteRoles = [
  "mainBackground",
  "secondaryBackground",
  "accent",
  "headingOnDark",
  "lightBackground",
] as const;
export const paletteRoleSchema = z.enum(paletteRoles);
export type PaletteRole = z.infer<typeof paletteRoleSchema>;

export const textSlots = ["headline", "subline", "cta"] as const;
export const textSlotSchema = z.enum(textSlots);
export type TextSlot = z.infer<typeof textSlotSchema>;

/** The text inside the image. Prices only ever appear within these strings. */
export const assetCopySchema = z.object({
  headline: z.string().trim().min(1).max(200),
  subline: z.string().trim().min(1).max(300).optional(),
  /** The call to action, drawn as a button. */
  cta: z.string().trim().min(1).max(60).optional(),
});
export type AssetCopy = z.infer<typeof assetCopySchema>;

const sizeSchema = z.object({ width: z.number().positive(), height: z.number().positive() });
export type Size = z.infer<typeof sizeSchema>;

/** What goes into a **Layout** and is chosen per **Asset**. */
export const designContentSchema = z.object({
  copy: assetCopySchema,
  /** The generated background, or null for a plain brand colour. */
  background: z.object({ mediaId: z.uuid() }).nullable(),
  /** The cut-out product photo, with the size of the cut-out. */
  photo: sizeSchema.extend({ mediaId: z.uuid() }).nullable(),
  /** Text colours the user chose instead of the ones of the **Layout**. */
  colors: z.partialRecord(textSlotSchema, paletteRoleSchema).optional(),
});
export type DesignContent = z.infer<typeof designContentSchema>;

const boxSchema = sizeSchema.extend({ x: z.number(), y: z.number() });
export type Box = z.infer<typeof boxSchema>;

const imageLayerSchema = boxSchema.extend({
  type: z.literal("image"),
  source: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("background"), mediaId: z.uuid() }),
    z.object({ kind: z.literal("photo"), mediaId: z.uuid() }),
    /** The logo of the **Brand kit** that suits this background. */
    z.object({ kind: z.literal("logo"), on: z.enum(["dark", "light"]) }),
  ]),
  /** `cover` fills the box and crops what is outside; `contain` shows the whole image. */
  fit: z.enum(["cover", "contain"]),
});
export type ImageLayer = z.infer<typeof imageLayerSchema>;

const shapeLayerSchema = boxSchema.extend({
  type: z.literal("shape"),
  /** `button` belongs to the call to action; `fill` is decoration, or shade that keeps text readable. */
  purpose: z.enum(["fill", "button"]),
  color: paletteRoleSchema,
  opacity: z.number().min(0).max(1),
  /** Corner radius. */
  radius: z.number().min(0),
  /** Fades out completely towards one side, over the last `length` pixels. */
  fade: z
    .object({ to: z.enum(["top", "right", "bottom", "left"]), length: z.number().positive() })
    .optional(),
});
export type ShapeLayer = z.infer<typeof shapeLayerSchema>;

const textLayerSchema = boxSchema.extend({
  type: z.literal("text"),
  slot: textSlotSchema,
  /** The text, already broken into lines. Whoever draws it never wraps it again. */
  lines: z.array(z.string()).min(1),
  /** False when the text is too long even at its smallest size. The **Brand check** fails it. */
  fits: z.boolean(),
  font: z.enum(["heading", "body"]),
  weight: z.union([z.literal(400), z.literal(700)]),
  size: z.number().positive(),
  /** The height of one line, as a multiple of `size`. */
  lineHeight: z.number().positive(),
  align: z.enum(["left", "center", "right"]),
  color: paletteRoleSchema,
});
export type TextLayer = z.infer<typeof textLayerSchema>;

export const layerSchema = z.discriminatedUnion("type", [
  imageLayerSchema,
  shapeLayerSchema,
  textLayerSchema,
]);
export type Layer = z.infer<typeof layerSchema>;

export const designDocSchema = sizeSchema.extend({
  version: z.literal(1),
  layoutKey: z.string(),
  content: designContentSchema,
  /** From back to front, in pixels. */
  layers: z.array(layerSchema).min(1),
});
export type DesignDoc = z.infer<typeof designDocSchema>;
