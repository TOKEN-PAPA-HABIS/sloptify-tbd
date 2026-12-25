# API (oRPC)

All reads and writes between the UI and the server are oRPC procedures in `packages/api`. There are no server actions and no hand-written route handlers for app data. The only route files are the oRPC catch-all and the Better Auth handler.

## Procedures

- `publicProcedure` has no auth check.
- `protectedProcedure` throws `ORPCError("UNAUTHORIZED")` when there is no session, and narrows `context.session` to non-null.

Both live in `packages/api/src/index.ts`. Validate input with Zod (`zod` v4) through `.input(schema)`, and signal failures with `ORPCError` codes (`NOT_FOUND`, `FORBIDDEN`, `BAD_REQUEST`, …) rather than returning error objects.

```ts
// packages/api/src/routers/<feature>.ts
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { protectedProcedure } from "../index";

export const featureRouter = {
  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      const row = await context.db.query.thing.findFirst({ where: { id: input.id } });
      if (!row) throw new ORPCError("NOT_FOUND");
      return row;
    }),
};
```

Inputs and outputs that a screen or a second procedure also needs are **contracts**: Zod schemas in `packages/api/src/contracts/<feature>.ts`. A form or component imports them from `@visora/api/contracts/<feature>`, so these files stay free of server code. Give every procedure an `.output()`, which also keeps private columns out of the response.

Mount each feature router in `appRouter` (`packages/api/src/routers/index.ts`) as a namespace: `feature: featureRouter`. One file per feature keeps the root router a short index.

## Error codes

An error the UI reacts to is a named code in `packages/api/src/contracts/errors.ts`. The procedure declares it and throws it from `errors`:

```ts
startReading: protectedProcedure
  .errors(pickErrors("BRAND_REQUIRED", "FILES_MISSING"))
  .handler(async ({ errors }) => {
    throw errors.FILES_MISSING({ data: { missing: ["logo"] } });
  }),
```

In the client, `isDefinedError(error)` from `@orpc/client` narrows it, and then `error.code` and `error.data` are typed. Translate the code; the message is for developers. Another user's row answers with the same "not found" code as a missing one.

## Placeholder data

The procedures are real. To build a screen for a state that is hard to reach, such as a **Paused run**, choose a placeholder state: `brandKit`, `campaign`, `approval` and `agentRun` then answer with fake data from `packages/api/src/placeholder.ts` and `placeholder-campaign.ts`, and save nothing. Every `campaign` procedure except `list` does this. Run this in the browser console of local development and reload:

```js
document.cookie = "visora-placeholder=reading; path=/";
```

The states are:

- **Brand kit** page: `reading`, `ready`, `font_missing`, `logo_missing`, `no_rereads`, `paused`, `failed` and `approved`.
- **Plan** page: `plan_making`, `plan_changing`, `plan_ready`, `plan_no_dates`, `plan_no_changes_left`, `plan_empty`, `plan_paused`, `plan_failed`, `plan_goal_declined` and `plan_approved`. `campaign.get` answers for any id, and the brand kit counts as approved.

The cookie works only in local development. A mutation does not move the state on: change the cookie to see the next screen, and delete it (`max-age=0`) to go back to real data.

Reading real files needs the worker (`bun run dev` starts it) and a key in `apps/worker/.env` (`docs/env.md`). Without a key the run ends as `failed`. One read costs a few cents.

## Tests

`bun run test` needs the local Postgres and object storage (`bun run db:start` and `bun run storage:start`). Tests call the procedures as a signed-in user, against a real database: see `packages/api/tests/brand.test.ts`.

- `createTestDatabase()` from `@visora/db/testing` makes a migrated database for one test file and drops it afterwards. Your development data is never touched.
- `signedInClient(db)` from `packages/api/tests/client.ts` signs up a new user and returns a client for that user. Call it twice to test that one user cannot reach another's data.
- A procedure that queues an **Agent run** or a **Photo check** needs a queue: `signedInClient(db, { jobs })`, as in `packages/api/tests/agent-run.test.ts`. No worker runs in tests, so the job stays queued.
- Files go to `createMemoryStorage()` from `@visora/storage/memory`. Pass your own as `signedInClient(db, { storage })` to upload a file or look at what is stored, as in `packages/api/tests/media.test.ts`.
- `toMatchObject` with `expect.any(…)` writes the matcher into the object it checks (Bun 1.4). Read what you still need from the object first.
- Check what a caller can see: returned data and error codes, not SQL or internal functions.
- Set `TEST_DATABASE_URL` when Postgres does not match `docker-compose.yml`.

## Golden path: a feature end to end

1. **Schema:** add tables to `packages/db/src/schema/<feature>.ts`, re-export them from `schema/index.ts`, add relations, then run `db:generate` and `db:migrate` (see `docs/database.md`).
2. **Procedures:** create `packages/api/src/contracts/<feature>.ts` and `packages/api/src/routers/<feature>.ts`, mount the router in `appRouter`, and test it.
3. **Client:** in a `"use client"` component, call `useQuery(orpc.<feature>.<proc>.queryOptions({ input }))` for reads and `useMutation(orpc.<feature>.<proc>.mutationOptions())` for writes. After a mutation succeeds, invalidate the affected queries through `queryClient.invalidateQueries({ queryKey: orpc.<feature>.key() })`.
4. **UI:** build with `@visora/ui` components (see `docs/ui.md`). For a form, follow its Forms section.
5. **Verify:** `bun run check`, `bun run check-types`, `bun run test`, then exercise the feature in the running app.

## Server-side data

When a server component needs data, it calls the router in-process through a server-side oRPC client, not by importing `db` into the page. That client does not exist yet. The first feature that needs it adds `apps/web/src/utils/orpc.server.ts`, built with `createRouterClient(appRouter, { context: ... })` from `@orpc/server`, with the context built from `services.ts` and the request headers. That feature also updates this section.

Session gating alone (for example, redirect to `/sign-in`) uses `auth.api.getSession` directly. See `docs/auth.md`.

## Client setup

`apps/web/src/utils/orpc.ts` exports:

- `client`, the raw typed client,
- `orpc`, the TanStack Query helpers,
- `getQueryClient()`.

Query errors show a toast with a retry action globally, so component code does not need its own error toasts for queries. The exception is an error the procedure declares with `.errors()`: it is not retried and shows no toast, so the screen has to handle it. `components/campaign/campaign-workspace.tsx` is an example, and also shows `LoadError` for data that never arrived and how to poll while the agent works.

## OpenAPI

The router is also exposed as REST with a reference UI at `/api/rpc/api-reference`. Procedures need no extra configuration to appear there. Add `.route({ method, path })` only when you want a stable REST path.

## References

oRPC is newer than most training data. Check the installed types in `node_modules/@orpc/*` before you rely on a remembered API.
