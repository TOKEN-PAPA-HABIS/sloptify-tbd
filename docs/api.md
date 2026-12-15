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

Mount each feature router in `appRouter` (`packages/api/src/routers/index.ts`) as a namespace: `feature: featureRouter`. One file per feature keeps the root router a short index.

## Golden path: a feature end to end

1. **Schema:** add tables to `packages/db/src/schema/<feature>.ts`, re-export them from `schema/index.ts`, add relations, then run `db:generate` and `db:migrate` (see `docs/database.md`).
2. **Procedures:** create `packages/api/src/routers/<feature>.ts` and mount it in `appRouter`.
3. **Client:** in a `"use client"` component, call `useQuery(orpc.<feature>.<proc>.queryOptions({ input }))` for reads and `useMutation(orpc.<feature>.<proc>.mutationOptions())` for writes. After a mutation succeeds, invalidate the affected queries through `queryClient.invalidateQueries({ queryKey: orpc.<feature>.key() })`.
4. **UI:** build with `@sloptify-tbd/ui` components (see `docs/ui.md`). Use TanStack Form for forms, following `components/sign-in-form.tsx`.
5. **Verify:** `bun run check`, `bun run check-types`, then exercise the feature in the running app.

## Server-side data

When a server component needs data, it calls the router in-process through a server-side oRPC client, not by importing `db` into the page. That client does not exist yet. The first feature that needs it adds `apps/web/src/utils/orpc.server.ts`, built with `createRouterClient(appRouter, { context: ... })` from `@orpc/server`, with the context built from `services.ts` and the request headers. That feature also updates this section.

Session gating alone (for example, redirect to `/login`) uses `auth.api.getSession` directly. See `docs/auth.md`.

## Client setup

`apps/web/src/utils/orpc.ts` exports:

- `client`, the raw typed client,
- `orpc`, the TanStack Query helpers,
- `getQueryClient()`.

Query errors show a toast with a retry action globally, so component code does not need its own error toasts for queries.

## OpenAPI

The router is also exposed as REST with a reference UI at `/api/rpc/api-reference`. Procedures need no extra configuration to appear there. Add `.route({ method, path })` only when you want a stable REST path.

## References

oRPC is newer than most training data. Check the installed types in `node_modules/@orpc/*` before you rely on a remembered API.
