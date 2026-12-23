# Auth (Better Auth)

Better Auth `1.7.30`, with email and password enabled, the Drizzle adapter (relations v2) and the `nextCookies` plugin. It is configured in `packages/auth/src/index.ts` (`createAuth`) and instantiated in `apps/web/src/services.ts`.

## Getting the session

| Where                     | How                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| oRPC procedure            | `context.session`. Use `protectedProcedure` when a user is required.                                           |
| Server component / layout | `await auth.api.getSession({ headers: await headers() })`, then `redirect("/sign-in")` if there is no session. |
| Client component          | `authClient.useSession()` from `apps/web/src/lib/auth-client.ts`.                                              |
| Type                      | `Session` from `@visora/auth` (server), `typeof authClient.$Infer.Session` (client).                           |

Authorization (who may touch which row) is checked inside procedures, against `context.session.user.id`. Hiding UI is not an authorization check.

## Pages

`app/(auth)/layout.tsx` sends signed-in users to `/home`, and `app/(app)/layout.tsx` sends guests to `/sign-in`. Put every page that needs a user under `(app)`.

## User preferences

`displayLanguage` and `contentLanguage` (`"id" | "en"`, default `"id"`) are `additionalFields`, so they arrive with `session.user`. Change them with `authClient.updateUser`, which validates the value; `authClient` infers both fields from the server config. The page language itself is read from the `visora_locale` cookie, so after changing `displayLanguage` also call `saveLocale` (`apps/web/src/i18n/locale.ts`) and refresh the router.

## Changing the auth config

Adding a plugin, a provider or user fields changes the required tables:

1. Edit `createAuth` in `packages/auth/src/index.ts`. Add any new secrets to `.env.schema` (see `docs/env.md`) and to the `AuthConfig` type.
2. Run `bun run auth:generate`. It rewrites `packages/db/src/schema/auth.ts` from `apps/web/src/services.ts`.
3. Run `bun run db:generate` and `bun run db:migrate`, and commit the schema together with the migration (see `docs/database.md`).
4. If the plugin has a client counterpart, add it to `authClient` as well.

The installed skills `better-auth-best-practices`, `better-auth-security-best-practices` and `email-and-password-best-practices` cover Better Auth APIs, hardening, and email and password flows.
