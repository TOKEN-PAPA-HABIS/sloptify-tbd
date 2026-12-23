# Architecture

## Workspace graph

```
apps/web ──► @visora/api ──► @visora/auth ──► @visora/db
    │                 └──────────────────────────────────────►┘
    ├──► @visora/ui
    └──► @visora/config (tsconfig only; every workspace extends it)
```

Dependencies point one way only, from left to right. `db` knows nothing about `auth` or `api`, and `ui` knows nothing about data.

- **`packages/db`** owns the Drizzle schema (`src/schema/`), relations (`src/relations.ts`) and migrations (`src/migrations/`). It exports `createDb(env)`, the `Database` type and, for tests, `createTestDatabase()`. `src/values/` holds the Zod schemas of enums and JSON columns. It imports no Drizzle, because the browser loads it through the API contracts.
- **`packages/auth`** exports `createAuth(env, db)` and the `Session` type. It reads the auth tables from `@visora/db/schema/auth`.
- **`packages/api`** exports `publicProcedure` and `protectedProcedure` from `src/index.ts`, the `Context` type from `src/context.ts`, the Zod contracts from `src/contracts/`, and `appRouter`, `AppRouter` and `AppRouterClient` from `src/routers/index.ts`.
- **`packages/ui`** exports components, hooks, lib helpers and `globals.css` through subpath exports, e.g. `@visora/ui/components/button`.
- **`apps/web`** composes everything and holds no domain logic.

## Dependency injection

Shared packages never read env or create singletons. The app owns configuration and wiring:

1. `apps/web/src/services.ts` builds the singletons: `db = createDb(ENV)`, `auth = createAuth(ENV, db)`.
2. `apps/web/src/context.ts` builds the oRPC `Context` for each request: `{ db, session }`.
3. Procedures in `packages/api` receive `db` and `session` only through `context`.

New packages follow the same shape. Export a `createX(config, deps)` factory plus a narrow config type (for example `DatabaseConfig` or `AuthConfig`), and wire it in `services.ts`.

## Request flow

- **Client component → API:** `useQuery(orpc.<procedure>.queryOptions())` sends an RPC request to `POST /api/rpc/*`, handled by `app/api/rpc/[[...rest]]/route.ts`. That route builds the context and dispatches to `appRouter`.
- **OpenAPI:** the same router is served as REST, with a reference UI, under `/api/rpc/api-reference`.
- **Auth:** `/api/auth/*` is Better Auth's own handler (`app/api/auth/[...all]/route.ts`).
- **Server components:** they read the session with `auth.api.getSession({ headers: await headers() })` for gating. For data, see `docs/api.md` → "Server-side data".

## TypeScript project references

`api`, `auth` and `db` are composite projects that export `.ts` source directly. `apps/web` references `packages/api`, and its `build` and `check-types` scripts run `tsc -b ../../packages/api` first. A type error inside a package therefore surfaces as a failure of `web`'s checks, so read the first error in the output.

Path aliases in `apps/web`:

- `@/*` → `apps/web/src/*`
- `@visora/ui/*` → `packages/ui/src/*`

## Conventions

- File names are kebab-case (`sign-in-form.tsx`).
- Client components start with `"use client"`. Pages stay server components unless they need client hooks. Put the interactive part in a sibling client component, as `dashboard/page.tsx` does with `dashboard.tsx`.
- Next config enables `typedRoutes` (links and `redirect()` targets are type-checked) and the React Compiler, so leave out manual `useMemo` and `useCallback` unless you have measured a need.
