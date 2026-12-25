/** The original ISNet model (Apache-2.0) in the ONNX export that rembg publishes (ADR 0012). */
export const cutoutModel = {
  url: "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx",
  sha256: "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a",
  /** Not committed: it is 170 MB. `bun run model:download` in this package gets it. */
  path: new URL("../models/isnet-general-use.onnx", import.meta.url).pathname,
};
