import { rename } from "node:fs/promises";

import { cutoutModel } from "../src/cutout-model";

const { url, sha256, path } = cutoutModel;
const checksum = (bytes: Uint8Array) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex");

const saved = Bun.file(path);
if (!(await saved.exists()) || checksum(await saved.bytes()) !== sha256) {
  console.info("[imaging] downloading the cut-out model (170 MB), once");
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const bytes = await response.bytes();
  const found = checksum(bytes);
  if (found !== sha256) throw new Error(`The cut-out model has checksum ${found}, not ${sha256}`);
  // Renamed at the end, so a download that was cut off never looks complete.
  await Bun.write(`${path}.part`, bytes);
  await rename(`${path}.part`, path);
}
