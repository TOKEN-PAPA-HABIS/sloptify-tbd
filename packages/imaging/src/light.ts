import sharp from "sharp";

/** Enough pixels to judge the light of a whole photo. */
const SAMPLE_PX = 256;
/** The brightest hundredth of a normal photo is at least twice this bright, from 0 to 255. */
const DARK = 90;

/**
 * Whether a photo was taken with far too little light. A dark product in good light is fine: something
 * in such a photo is still bright.
 */
export async function isTooDark(photo: Uint8Array): Promise<boolean> {
  const levels = await sharp(photo)
    .resize({ width: SAMPLE_PX, height: SAMPLE_PX, fit: "inside" })
    // Without its background, a dark product says nothing about the light.
    .flatten({ background: "#ffffff" })
    .greyscale()
    .raw()
    .toBuffer();
  const brightest = levels.toSorted((a, b) => b - a);
  return brightest[Math.floor(brightest.length / 100)]! < DARK;
}
