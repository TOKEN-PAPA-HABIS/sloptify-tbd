import sharp from "sharp";

const MAX_PX = 1024;

/**
 * A small JPEG for a vision model to look at. A transparent image gets a grey background, on which
 * both a white and a black logo can be seen.
 */
export async function shrinkForModel(bytes: Uint8Array): Promise<Uint8Array> {
  return sharp(bytes)
    .autoOrient()
    .resize({ width: MAX_PX, height: MAX_PX, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#808080" })
    .toColourspace("srgb")
    .jpeg({ quality: 85 })
    .toBuffer();
}
