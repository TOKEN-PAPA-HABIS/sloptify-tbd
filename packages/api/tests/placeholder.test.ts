import { createTestDatabase } from "@visora/db/testing";
import { afterAll, beforeAll, expect, test } from "bun:test";

import { placeholderSchema } from "../src/placeholder";
import { signedInClient } from "./client";

// Placeholder data has to follow the contracts too. Delete this with src/placeholder.ts.

let database: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.drop());

const expected = {
  no_brand: { state: "profile" },
  files_missing: { state: "upload", missing: ["past_posts"] },
  files_ready: { state: "upload", missing: [] },
  reading: { state: "reading", stage: "extract_palette" },
  ready: { state: "review", brandKit: { missing: [] }, rereadsLeft: 3 },
  font_missing: { state: "review", brandKit: { missing: ["headingFont"] } },
  logo_missing: { state: "review", brandKit: { missing: ["logoDark"] } },
  no_rereads: { state: "review", rereadsLeft: 0 },
  paused: { state: "paused", run: { error: "provider_quota" } },
  failed: { state: "failed", run: { error: "unexpected" } },
  approved: { state: "approved", brandKit: { status: "approved" } },
};

test.each(placeholderSchema.options)("%s returns its state", async (placeholder) => {
  const client = await signedInClient(database.db, { placeholder });

  expect(await client.brandKit.current()).toMatchObject(expected[placeholder]);
});

test("without a chosen state, the step follows from the user's brand", async () => {
  const client = await signedInClient(database.db);
  expect(await client.brandKit.current()).toEqual({ state: "profile" });

  await client.brand.save({
    name: "Kopi Senja",
    category: "food_drink",
    city: "Bogor",
    mainCustomer: "Mahasiswa",
  });

  expect(await client.brandKit.current()).toMatchObject({ state: "upload" });
});

test("a brand kit with a missing font cannot be approved, and the error says what is missing", async () => {
  const client = await signedInClient(database.db, { placeholder: "font_missing" });
  const current = await client.brandKit.current();
  if (current.state !== "review") throw new Error("Expected a proposal");

  const decision = client.approval.decide({
    approvalId: current.approvalId,
    decision: "approved",
  });

  await expect(decision).rejects.toMatchObject({
    code: "BRAND_KIT_INCOMPLETE",
    data: { missing: ["headingFont"] },
  });
});

test("an upload goes from request to file", async () => {
  const client = await signedInClient(database.db, { placeholder: "files_missing" });

  const { uploadId } = await client.media.requestUpload({
    kind: "past_post",
    mime: "image/png",
    sizeBytes: 1000,
  });

  expect(await client.media.completeUpload({ uploadId })).toMatchObject({ kind: "past_post" });
  await expect(
    client.media.requestUpload({ kind: "past_post", mime: "image/svg+xml", sizeBytes: 1000 }),
  ).rejects.toMatchObject({ code: "UNSUPPORTED_FILE" });
  await expect(
    client.media.requestUpload({ kind: "logo", mime: "image/png", sizeBytes: 11 * 1024 * 1024 }),
  ).rejects.toMatchObject({ code: "FILE_TOO_BIG" });
});
