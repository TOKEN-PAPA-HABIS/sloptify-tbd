import sharp from "sharp";

/** Refuses images that would take too much memory. Phones make photos of up to 50 megapixels. */
const MAX_PIXELS = 64_000_000;
/** The long side of a PNG made from an SVG. */
const SVG_RENDER_PX = 2048;

const mimeByFormat: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
};
const extensionByMime: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type StoredImage = {
  bytes: Uint8Array;
  mime: string;
  extension: string;
  /** As shown, so after applying the rotation a phone camera stores. */
  width: number;
  height: number;
};

/**
 * Checks an uploaded file by its content and makes it safe to store. An SVG can carry scripts, so it
 * becomes a PNG; sharp runs no scripts and loads nothing the SVG points to. Other images stay as
 * they are. Null when the file is broken, too large to open, or its real type is not in `accepts`.
 */
export async function readUpload(
  bytes: Uint8Array,
  accepts: readonly string[],
): Promise<StoredImage | null> {
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: "error" });
    const { format, autoOrient } = await image.metadata();
    const mime = mimeByFormat[format];
    if (!mime || !accepts.includes(mime)) return null;

    if (mime === "image/svg+xml") {
      const { data, info } = await image
        .resize({ width: SVG_RENDER_PX, height: SVG_RENDER_PX, fit: "inside" })
        .png()
        .toBuffer({ resolveWithObject: true });
      return stored(data, "image/png", info);
    }

    // The metadata comes from the header. Decoding finds a file that is cut off or damaged.
    await image.resize(64).raw().toBuffer();
    return stored(bytes, mime, autoOrient);
  } catch {
    return null;
  }
}

function stored(
  bytes: Uint8Array,
  mime: string,
  { width, height }: { width: number; height: number },
): StoredImage {
  return { bytes, mime, extension: extensionByMime[mime]!, width, height };
}
