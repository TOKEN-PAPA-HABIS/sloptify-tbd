import type { Database } from "@visora/db";
import { createTestDatabase } from "@visora/db/testing";
import type { Palette } from "@visora/db/values/brand";
import { createMemoryStorage } from "@visora/storage/memory";
import { afterAll, beforeAll, expect, test } from "bun:test";
import sharp from "sharp";

import { createBackgrounds } from "../src/background";
import { createCloudflare, createImageProvider } from "../src/image-provider";
import { isQuotaError } from "../src/provider-error";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let db: Database;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.drop());

const color = (hex: string) => ({ hex, name: hex, share: null });
const palette: Palette = {
  mainBackground: color("#2B1B12"),
  secondaryBackground: color("#5A3A26"),
  accent: color("#E8833A"),
  headingOnDark: color("#FFF4E6"),
  lightBackground: color("#F7EBDD"),
};
const signal = new AbortController().signal;
const config = {
  IMAGE_PROVIDER: "cloudflare",
  IMAGE_MODEL: "flux-2-klein-4b",
  CLOUDFLARE_ACCOUNT_ID: "account",
  CLOUDFLARE_API_TOKEN: "token",
} as const;

const picture = (width = 64, height = 80) =>
  sharp({ create: { width, height, channels: 3, background: "#2B1B12" } })
    .jpeg()
    .toBuffer();
const answers = (image: Buffer) =>
  Response.json({ result: { image: image.toString("base64") }, success: true, errors: [] });
const refuses = (status: number, code: number, message = "refused") =>
  Response.json({ result: null, success: false, errors: [{ code, message }] }, { status });

/** Cloudflare, answering with `script`, one entry per request. */
function cloudflare(...script: (Response | Error)[]) {
  const requests: Request[] = [];
  const provider = createCloudflare(config, {
    retryDelayMs: 0,
    fetch: async (request) => {
      const answer = script[requests.push(request) - 1];
      if (!answer) throw new Error("Cloudflare was called more often than the script allows");
      if (answer instanceof Error) throw answer;
      return answer;
    },
  });
  return { provider, requests };
}
const scene = (text: string) => ({ scene: text, width: 1080, height: 1350, palette, signal });

test("the stub draws the brand's colours at the exact size, without a key", async () => {
  const provider = createImageProvider({ IMAGE_PROVIDER: "stub", IMAGE_MODEL: "any" });
  const makeBackground = createBackgrounds({ db, storage: createMemoryStorage(), provider });
  const image = await makeBackground(scene("A café table"));

  expect(image).toMatchObject({ mime: "image/jpeg", width: 1080, height: 1350 });
  const [r, g, b] = await sharp(image.bytes)
    .extract({ left: 300, top: 100, width: 1, height: 1 })
    .raw()
    .toBuffer();
  expect(Math.abs(r! - 0x2b) + Math.abs(g! - 0x1b) + Math.abs(b! - 0x12)).toBeLessThan(12);
});

test("Cloudflare gets the scene with the brand's colours and the rule against text", async () => {
  const { provider, requests } = cloudflare(answers(await picture()));
  const makeBackground = createBackgrounds({ db, storage: createMemoryStorage(), provider });
  const image = await makeBackground(scene("A quiet terrace"));
  expect(image).toMatchObject({ mime: "image/jpeg", width: 64, height: 80 });

  const [request] = requests;
  expect(request!.url).toEndWith("/accounts/account/ai/run/@cf/black-forest-labs/flux-2-klein-4b");
  expect(request!.headers.get("authorization")).toBe("Bearer token");
  const form = await request!.formData();
  expect(form.get("width")).toBe("1080");
  expect(form.get("height")).toBe("1350");
  for (const part of ["A quiet terrace", "#2B1B12", "#E8833A", "No text", "no logos"]) {
    expect(form.get("prompt")).toContain(part);
  }
});

test("the same request is not paid for twice; another scene, size or lost file is", async () => {
  const image = await picture();
  const { provider, requests } = cloudflare(...Array.from({ length: 4 }, () => answers(image)));
  const storage = createMemoryStorage();
  const makeBackground = createBackgrounds({ db, storage, provider });

  const first = await makeBackground(scene("A garden"));
  const again = await makeBackground(scene("A garden"));
  expect(Buffer.from(again.bytes).equals(Buffer.from(first.bytes))).toBe(true);
  expect(requests).toHaveLength(1);

  await makeBackground(scene("A beach"));
  await makeBackground({ ...scene("A garden"), height: 1080 });
  expect(requests).toHaveLength(3);

  storage.files.clear();
  await makeBackground(scene("A garden"));
  expect(requests).toHaveLength(4);
});

test("a short outage is tried again", async () => {
  const { provider, requests } = cloudflare(
    refuses(429, 3040, "Out of capacity"),
    new Response("<html>Bad gateway</html>", { status: 502 }),
    answers(await picture()),
  );
  await provider.generate({ ...scene(""), prompt: "A garden" });
  expect(requests).toHaveLength(3);
});

test("an outage that lasts is an error, and not a quota", async () => {
  const { provider, requests } = cloudflare(
    ...Array.from({ length: 3 }, () => new Error("offline")),
  );
  const error = await provider.generate({ ...scene(""), prompt: "A garden" }).catch((e) => e);
  expect(error.message).toBe("The image provider did not answer");
  expect(isQuotaError(error)).toBe(false);
  expect(requests).toHaveLength(3);
});

test("a used up allowance is a quota, and is not tried again", async () => {
  const { provider, requests } = cloudflare(refuses(429, 3036));
  const error = await provider.generate({ ...scene(""), prompt: "A garden" }).catch((e) => e);
  expect(isQuotaError(error)).toBe(true);
  expect(requests).toHaveLength(1);
});

test("a refused prompt reaches the agent with the reason, and is not tried again", async () => {
  const { provider, requests } = cloudflare(refuses(400, 5007, "Prompt was flagged"));
  await expect(provider.generate({ ...scene(""), prompt: "A garden" })).rejects.toThrow(
    "Prompt was flagged",
  );
  expect(requests).toHaveLength(1);
});
