import sharp from "sharp";

/** Red, green, blue and alpha of every pixel, one byte each. */
export type Pixels = { data: Uint8Array; width: number; height: number };

/** Opens an image upright, no larger than `maxPx` on its long side. */
export async function readPixels(bytes: Uint8Array, maxPx: number): Promise<Pixels> {
  // `failOn` as in `readUpload`: a file that was accepted there has to open here.
  const { data, info } = await sharp(bytes, { failOn: "error" })
    .autoOrient()
    .resize({ width: maxPx, height: maxPx, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
