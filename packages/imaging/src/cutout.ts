import { InferenceSession, Tensor } from "onnxruntime-node";
import sharp from "sharp";

import type { StoredImage } from "./index";
import { cutoutModel } from "./cutout-model";
import { type Pixels, readPixels } from "./pixels";

/** The model looks at a square of this size. */
const MODEL_PX = 1024;
/** The long side of a cut-out: more than the tallest **Format** shows. */
const MAX_PX = 2000;
/**
 * How sure the model is that a pixel belongs to the product, from 0 to 1. Below the first number it
 * becomes transparent, above the second it is solid. This removes the faint haze around a product
 * and keeps soft edges.
 */
const HAZE = 0.27;
const SOLID = 0.86;
/** Pieces of what stands out: a pixel counts from this value of the mask, out of 255. */
const PIECE = 64;
/** A separate piece smaller than this part of the largest one is something else on the table. */
const MIN_PIECE = 0.01;
/**
 * A separate piece with a lower average than this, out of 255, is the ghost of something else, such
 * as a glass behind a plate. Real pieces are above 170.
 */
const FAINT = 128;
/** How far a soft edge can reach outside its piece, in pixels of the model's square. */
const EDGE_PX = 6;
/** A product covers at least this part of a photo; less is only noise. */
const MIN_SHARE = 0.005;

/**
 * Cuts the product out of a photo and removes the empty space around it. The product's own pixels
 * stay as they are. Null when nothing in the photo stands out.
 *
 * For the worker only: it loads a native module and takes almost 1 GB of memory while it runs, so
 * never cut out two photos at the same time (ADR 0012).
 */
export async function cutOut(photo: Uint8Array): Promise<StoredImage | null> {
  const pixels = await readPixels(photo, MAX_PX);
  const { data, width } = pixels;
  const mask = await makeMask(pixels);
  const box = boxAround(mask, pixels);
  if (!box) return null;

  // Joined here and not with sharp's `joinChannel`: sharp would crop the photo before it adds the mask.
  const cutout = Buffer.alloc(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      const from = (box.top + y) * width + box.left + x;
      const to = (y * box.width + x) * 4;
      cutout.set(data.subarray(from * 4, from * 4 + 3), to);
      // What was transparent in the photo stays transparent.
      cutout[to + 3] = Math.min(mask[from]!, data[from * 4 + 3]!);
    }
  }
  const bytes = await sharp(cutout, { raw: { width: box.width, height: box.height, channels: 4 } })
    .webp({ quality: 95, alphaQuality: 100, smartSubsample: true })
    .toBuffer();
  return {
    bytes: new Uint8Array(bytes),
    mime: "image/webp",
    extension: "webp",
    width: box.width,
    height: box.height,
  };
}

/** One byte per pixel: 0 for the surroundings, 255 for the product. */
async function makeMask({ data, width, height }: Pixels) {
  const square = await sharp(data, { raw: { width, height, channels: 4 } })
    // The model sees no transparency. On grey, both a black and a white product stand out.
    .flatten({ background: "#808080" })
    .resize(MODEL_PX, MODEL_PX, { fit: "fill" })
    .raw()
    .toBuffer();
  const count = MODEL_PX * MODEL_PX;
  // The model wants all red values first, then green, then blue, each from -0.5 to 0.5.
  const input = new Float32Array(count * 3);
  for (let pixel = 0; pixel < count; pixel++) {
    for (let channel = 0; channel < 3; channel++) {
      input[channel * count + pixel] = square[pixel * 3 + channel]! / 255 - 0.5;
    }
  }

  const sure = await runModel(input);
  const mask = Buffer.alloc(count);
  for (let pixel = 0; pixel < count; pixel++) {
    const level = (sure[pixel]! - HAZE) / (SOLID - HAZE);
    mask[pixel] = Math.round(Math.min(1, Math.max(0, level)) * 255);
  }
  removeCrumbs(mask);
  return sharp(mask, { raw: { width: MODEL_PX, height: MODEL_PX, channels: 1 } })
    .resize(width, height, { fit: "fill" })
    .toColourspace("b-w")
    .raw()
    .toBuffer();
}

/** Loads the model for one photo only, so an idle worker does not hold on to its memory. */
async function runModel(input: Float32Array) {
  // Without the arena it needs half the memory, and gives all of it back.
  const session = await InferenceSession.create(cutoutModel.path, { enableCpuMemArena: false });
  try {
    const [inputName, outputName] = [session.inputNames[0]!, session.outputNames[0]!];
    const tensor = new Tensor("float32", input, [1, 3, MODEL_PX, MODEL_PX]);
    const output = await session.run({ [inputName]: tensor }, [outputName]);
    return output[outputName]!.data as Float32Array;
  } finally {
    await session.release();
  }
}

/**
 * Clears small or faint pieces that are not connected to the product, such as the corner of a menu
 * beside a glass. Several products in one photo all stay.
 */
function removeCrumbs(mask: Buffer) {
  const seen = new Uint8Array(mask.length);
  const pieces: number[][] = [];
  for (let start = 0; start < mask.length; start++) {
    if (seen[start] || mask[start]! < PIECE) continue;
    seen[start] = 1;
    const piece = [start];
    // The list grows while it is read, until no neighbour is left.
    for (const pixel of piece) {
      for (const next of neighbours(pixel)) {
        if (seen[next] || mask[next]! < PIECE) continue;
        seen[next] = 1;
        piece.push(next);
      }
    }
    pieces.push(piece);
  }

  const largest = Math.max(0, ...pieces.map((piece) => piece.length));
  const solid = (piece: number[]) =>
    piece.reduce((sum, pixel) => sum + mask[pixel]!, 0) >= piece.length * FAINT;
  let edge = pieces
    .filter(
      (piece) => piece.length === largest || (piece.length >= largest * MIN_PIECE && solid(piece)),
    )
    .flat();
  const keep = new Uint8Array(mask.length);
  for (const pixel of edge) keep[pixel] = 1;
  for (let step = 0; step < EDGE_PX; step++) {
    const outside = edge.flatMap(neighbours).filter((pixel) => mask[pixel]! > 0 && !keep[pixel]);
    for (const pixel of outside) keep[pixel] = 1;
    edge = outside;
  }
  for (let pixel = 0; pixel < mask.length; pixel++) if (!keep[pixel]) mask[pixel] = 0;
}

/** The pixels above, below, left and right in the model's square. */
function neighbours(pixel: number) {
  const x = pixel % MODEL_PX;
  const found: number[] = [];
  if (x > 0) found.push(pixel - 1);
  if (x < MODEL_PX - 1) found.push(pixel + 1);
  if (pixel >= MODEL_PX) found.push(pixel - MODEL_PX);
  if (pixel < MODEL_PX * (MODEL_PX - 1)) found.push(pixel + MODEL_PX);
  return found;
}

function boxAround(mask: Buffer, { width, height }: Pixels) {
  let [left, top, right, bottom, covered] = [width, height, -1, -1, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x]! < PIECE) continue;
      covered++;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (covered < width * height * MIN_SHARE) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}
