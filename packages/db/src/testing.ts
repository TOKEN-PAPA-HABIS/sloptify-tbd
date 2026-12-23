import { migrate } from "drizzle-orm/node-postgres/migrator";
import { join } from "node:path";
import { Client } from "pg";

import { createDb } from "./index";

// Matches `bun run db:start`. Tests only create and drop databases of their own on this server.
const SERVER_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:password@localhost:5432/postgres";

async function onServer(statement: string) {
  const client = new Client({ connectionString: SERVER_URL });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

/** A new, migrated database for one test file. Call `drop` in `afterAll`. */
export async function createTestDatabase() {
  const name = `visora_test_${crypto.randomUUID().replaceAll("-", "")}`;
  await onServer(`create database ${name}`);

  const url = new URL(SERVER_URL);
  url.pathname = name;
  const db = createDb({ DATABASE_URL: url.href });
  await migrate(db, { migrationsFolder: join(import.meta.dirname, "migrations") });

  return {
    db,
    url: url.href,
    async drop() {
      await db.$client.end();
      await onServer(`drop database ${name}`);
    },
  };
}
