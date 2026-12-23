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
  reading: { state: "reading", stage: "extract_palette" },
  ready: { state: "review", brandKit: { missing: [] }, rereadsLeft: 3 },
  font_missing: { state: "review", brandKit: { missing: ["headingFont"] } },
  logo_missing: { state: "review", brandKit: { missing: ["logoOnDark"] } },
  no_rereads: { state: "review", rereadsLeft: 0 },
  paused: { state: "paused", run: { error: "provider_quota" } },
  failed: { state: "failed", run: { error: "unexpected" } },
  approved: { state: "approved", brandKit: { status: "approved" } },
};

test.each(placeholderSchema.options)("%s returns its state", async (placeholder) => {
  const client = await signedInClient(database.db, { placeholder });

  expect(await client.brandKit.current()).toMatchObject(expected[placeholder]);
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
