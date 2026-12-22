# Auth (Better Auth)

Better Auth `1.7.30`, with email and password enabled, the Drizzle adapter (relations v2) and the `nextCookies` plugin. It is configured in `packages/auth/src/index.ts` (`createAuth`) and instantiated in `apps/web/src/services.ts`.

## Getting the session

| Where                     | How                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| oRPC procedure            | `context.session`. Use `protectedProcedure` when a user is required.                                         |
| Server component / layout | `await auth.api.getSession({ headers: await headers() })`, then `redirect("/login")` if there is no session. |
| Client component          | `authClient.useSession()` from `apps/web/src/lib/auth-client.ts`.                                            |
| Type                      | `Session` from `@visora/auth` (server), `typeof authClient.$Infer.Session` (client).                         |

Authorization (who may touch which row) is checked inside procedures, against `context.session.user.id`. Hiding UI is not an authorization check.

## User preferences

`displayLanguage` and `contentLanguage` (`"id" | "en"`, default `"id"`) are `additionalFields`, so they arrive with `session.user`. Change them with Better Auth's `update-user` endpoint, which validates the value. `authClient` does not infer them yet: add the `inferAdditionalFields` client plugin with the Settings page.

## Changing the auth config

Adding a plugin, a provider or user fields changes the required tables:

1. Edit `createAuth` in `packages/auth/src/index.ts`. Add any new secrets to `.env.schema` (see `docs/env.md`) and to the `AuthConfig` type.
2. Run `bun run auth:generate`. It rewrites `packages/db/src/schema/auth.ts` from `apps/web/src/services.ts`.
3. Run `bun run db:generate` and `bun run db:migrate`, and commit the schema together with the migration (see `docs/database.md`).
4. If the plugin has a client counterpart, add it to `authClient` as well.

The installed skills `better-auth-best-practices`, `better-auth-security-best-practices` and `email-and-password-best-practices` cover Better Auth APIs, hardening, and email and password flows.
