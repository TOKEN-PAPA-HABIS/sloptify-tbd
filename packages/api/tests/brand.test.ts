import { createTestDatabase } from "@visora/db/testing";
import { afterAll, beforeAll, expect, test } from "bun:test";

import { signedInClient, signedOutClient } from "./client";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.drop());

const kopiSenja = {
  name: "Kopi Senja",
  category: "food_drink",
  city: "Bogor",
  mainCustomer: "Mahasiswa dan pekerja muda di sekitar kampus",
} as const;

test("a user reads back the brand they saved", async () => {
  const client = await signedInClient(database.db);
  expect(await client.brand.get()).toBeNull();

  const saved = await client.brand.save(kopiSenja);

  expect(saved).toEqual({ id: expect.any(String), ...kopiSenja });
  expect(await client.brand.get()).toEqual(saved);
});

test("saving again updates the same brand", async () => {
  const client = await signedInClient(database.db);
  const first = await client.brand.save(kopiSenja);

  const second = await client.brand.save({ ...kopiSenja, city: "Depok" });

  expect(second).toEqual({ ...first, city: "Depok" });
  expect(await client.brand.get()).toEqual(second);
});

test("a user cannot read or change another user's brand", async () => {
  const owner = await signedInClient(database.db);
  const other = await signedInClient(database.db);
  const owned = await owner.brand.save(kopiSenja);

  expect(await other.brand.get()).toBeNull();

  const others = await other.brand.save({ ...kopiSenja, name: "Teh Pagi" });
  expect(others.id).not.toBe(owned.id);
  expect(await owner.brand.get()).toEqual(owned);
});

test("a signed-out visitor is refused", async () => {
  const client = signedOutClient(database.db);

  await expect(client.brand.get()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(client.brand.save(kopiSenja)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
});

test("an empty name is refused", async () => {
  const client = await signedInClient(database.db);

  await expect(client.brand.save({ ...kopiSenja, name: "  " })).rejects.toMatchObject({
    code: "BAD_REQUEST",
  });
});
