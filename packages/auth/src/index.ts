import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@visora/db";
import * as schema from "@visora/db/schema/auth";
import { betterAuth } from "better-auth";
import type { DBFieldAttribute } from "better-auth/db";
import { nextCookies } from "better-auth/next-js";
import { z } from "zod";

export type AuthConfig = {
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
};

const languages = ["id", "en"] as const;

const languageField = {
  type: [...languages],
  required: true,
  defaultValue: "id",
  // Better Auth does not check a literal-union `type` at runtime.
  validator: { input: z.enum(languages) },
} satisfies DBFieldAttribute;

export function createAuth(env: AuthConfig, database: Database) {
  return betterAuth({
    database: drizzleAdapter(database, {
      provider: "pg",
      schema,
    }),
    trustedOrigins: [env.BETTER_AUTH_URL],
    emailAndPassword: { enabled: true },
    user: {
      additionalFields: {
        displayLanguage: languageField,
        contentLanguage: languageField,
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    plugins: [nextCookies()],
  });
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
