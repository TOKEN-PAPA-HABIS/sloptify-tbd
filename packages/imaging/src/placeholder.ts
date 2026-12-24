import sharp from "sharp";

type PlaceholderInput = {
  width: number;
  height: number;
  /** Hex colours: the first fills most of the picture, the last is a small accent. */
  colors: { main: string; second: string; accent: string };
};

/** A plain picture in the brand's colours, where a generated background would be. */
export async function drawPlaceholder({ width, height, colors }: PlaceholderInput) {
  const long = Math.max(width, height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0.3" stop-color="${colors.main}"/><stop offset="1" stop-color="${colors.second}"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="${width}" cy="0" r="${long * 0.35}" fill="${colors.accent}" opacity="0.25"/>
    <circle cx="0" cy="${height}" r="${long * 0.25}" fill="${colors.second}" opacity="0.6"/>
  </svg>`;
  return new Uint8Array(await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer());
}
