# Architecture

## Workspace graph

```
apps/web ─────► @visora/api, @visora/ui
apps/worker ──► @visora/agent, @visora/jobs

@visora/api ──► @visora/auth, @visora/jobs
@visora/auth, @visora/agent, @visora/jobs ──► @visora/db
```

The apps also import `auth`, `jobs` and `db` directly, only to wire them. Every workspace extends the tsconfig of `@visora/config`.

Dependencies point one way only, from top to bottom. `db` knows nothing about the packages above it, and `ui` knows nothing about data. `api` and `agent` do not know each other: they meet in the database and the queue, so the web app never loads the AI SDK.

- **`packages/db`** owns the Drizzle schema (`src/schema/`), relations (`src/relations.ts`) and migrations (`src/migrations/`). It exports `createDb(env)`, the `Database` type and, for tests, `createTestDatabase()`. `src/values/` holds the Zod schemas of enums and JSON columns. It imports no Drizzle, because the browser loads it through the API contracts.
- **`packages/auth`** exports `createAuth(env, db)` and the `Session` type. It reads the auth tables from `@visora/db/schema/auth`.
- **`packages/api`** exports `publicProcedure` and `protectedProcedure` from `src/index.ts`, the `Context` type from `src/context.ts`, the Zod contracts from `src/contracts/`, and `appRouter`, `AppRouter` and `AppRouterClient` from `src/routers/index.ts`.
- **`packages/jobs`** is the queue between the two apps (pg-boss, in the same Postgres, in its own `pgboss` schema that it creates and migrates itself). It exports `createRunQueue(env)` for the sender and `startRunWorker(env, handlers)` for the worker.
- **`packages/agent`** runs the agent. It exports `createAgent({ db, model, definitions })`, `createAgentModel(env)` and the types to define a kind of **Agent run**.
- **`packages/ui`** exports components, hooks, lib helpers and `globals.css` through subpath exports, e.g. `@visora/ui/components/button`.
- **`apps/web`** composes everything and holds no domain logic.
- **`apps/worker`** is a small Bun process that wires `jobs` to `agent`. It is the only place with a model API key.

## Dependency injection

Shared packages never read env or create singletons. The app owns configuration and wiring:

1. `apps/web/src/services.ts` builds the singletons: `db = createDb(ENV)`, `auth = createAuth(ENV, db)`, `runs = createRunQueue(ENV)`. `apps/worker/src/index.ts` does the same for the worker.
2. `apps/web/src/context.ts` builds the oRPC `Context` for each request: `{ db, session, runs }`.
3. Procedures in `packages/api` receive `db`, `session` and `runs` only through `context`.

New packages follow the same shape. Export a `createX(config, deps)` factory plus a narrow config type (for example `DatabaseConfig` or `AuthConfig`), and wire it in the app that needs it.

## Request flow

- **Client component → API:** `useQuery(orpc.<procedure>.queryOptions())` sends an RPC request to `POST /api/rpc/*`, handled by `app/api/rpc/[[...rest]]/route.ts`. That route builds the context and dispatches to `appRouter`.
- **OpenAPI:** the same router is served as REST, with a reference UI, under `/api/rpc/api-reference`.
- **Auth:** `/api/auth/*` is Better Auth's own handler (`app/api/auth/[...all]/route.ts`).
- **Server components:** they read the session with `auth.api.getSession({ headers: await headers() })` for gating. For data, see `docs/api.md` → "Server-side data".

## Agent runs

The reasons are in ADR 0002 and ADR 0010. The loop is `packages/agent/src/index.ts`.

```
web:    change agent_run to "queued" and call runs.enqueue(tx, runId)   one transaction
worker: job → continueRun(runId)
          delete the steps of a turn that was never saved
          repeat: one model call → its tools run, each writes an agent_step
                  → save messages, status and a pending approval           one transaction
          stop at: waiting_approval | done | paused | failed
web:    approval.decide or agentRun.resume queues the next job
```

- **All state is in Postgres.** A job can stop anywhere, and the next one continues after the last saved turn. A turn that was not saved runs again, so **running a tool twice must give the same outcome as running it once**.
- **Queue a run only through `enqueue(tx, …)`**, in the transaction that sets it to `queued`. Otherwise a crash in between leaves a run that nobody picks up.
- **Jobs of one run never overlap.** A worker that stops hands its jobs back at once. One that is killed is noticed after about 40 seconds. After four retries the run becomes `failed`.
- **Errors:** a quota or credit refusal makes a **Paused run** (`provider_quota`). Other model errors make it `failed`, with the detail in the worker's log. A problem with our own database throws, and the queue retries.
- **A tool that throws does not end the run.** The model reads the message and can correct itself, so write that message for the model.
- **The history only grows.** Never edit, reorder or drop saved messages: Claude rejects a thinking block when anything before it changed.

To add a kind of run, write a `RunDefinition` (instructions, first messages, tools, what its **Approval** is about, `maxTurns`) and pass it to `createAgent` in `apps/worker/src/index.ts`. Test it with a scripted `MockLanguageModelV4`, as `packages/agent/tests/loop.test.ts` does; tests never call a real model.

## TypeScript project references

`api`, `auth`, `agent`, `jobs` and `db` are composite projects that export `.ts` source directly. `apps/web` references `packages/api`, and its `build` and `check-types` scripts run `tsc -b ../../packages/api` first; `apps/worker` does the same with `agent` and `jobs`. A type error inside a package therefore surfaces as a failure of the app's checks too, so read the first error in the output.

Path aliases in `apps/web`:

- `@/*` → `apps/web/src/*`
- `@visora/ui/*` → `packages/ui/src/*`

## Conventions

- File names are kebab-case (`sign-in-form.tsx`).
- Client components start with `"use client"`. Pages stay server components unless they need client hooks. Put the interactive part in a sibling client component, as `dashboard/page.tsx` does with `dashboard.tsx`.
- Next config enables `typedRoutes` (links and `redirect()` targets are type-checked) and the React Compiler, so leave out manual `useMemo` and `useCallback` unless you have measured a need.
