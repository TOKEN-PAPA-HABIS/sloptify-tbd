# Architecture

## Workspace graph

```
apps/web ─────► @visora/api, @visora/ui
apps/worker ──► @visora/agent, @visora/jobs

@visora/api ──► @visora/auth, @visora/jobs, @visora/storage, @visora/imaging, @visora/design-doc
@visora/agent ──► @visora/storage, @visora/imaging, @visora/fonts
@visora/auth, @visora/agent, @visora/jobs ──► @visora/db ──► @visora/design-doc ──► @visora/fonts
```

The apps also import `auth`, `jobs`, `db`, `storage` and `imaging` directly, only to wire them. `storage` and `imaging` depend on nothing internal, so both sides use them. `fonts` is a plain list that any package may import. Every workspace extends the tsconfig of `@visora/config`.

Dependencies point one way only, from top to bottom. `db` knows nothing about the packages above it (it uses `fonts` to accept only catalogue ids, and `design-doc` for the type of a stored design), and `ui` knows nothing about data. `api` and `agent` do not know each other: they meet in the database and the queue, so the web app never loads the AI SDK.

- **`packages/db`** owns the Drizzle schema (`src/schema/`), relations (`src/relations.ts`) and migrations (`src/migrations/`). It exports `createDb(env)`, the `Database` type and, for tests, `createTestDatabase()`. `src/values/` holds the Zod schemas of enums and JSON columns. It imports no Drizzle, because the browser loads it through the API contracts.
- **`packages/auth`** exports `createAuth(env, db)` and the `Session` type. It reads the auth tables from `@visora/db/schema/auth`.
- **`packages/api`** exports `publicProcedure` and `protectedProcedure` from `src/index.ts`, the `Context` type from `src/context.ts`, the Zod contracts from `src/contracts/`, and `appRouter`, `AppRouter` and `AppRouterClient` from `src/routers/index.ts`.
- **`packages/jobs`** is the queue between the two apps (pg-boss, in the same Postgres, in its own `pgboss` schema that it creates and migrates itself). It carries **Agent runs** and **Photo checks**. It exports `createJobQueue(env)` for the sender and `startWorker(env, handlers)` for the worker.
- **`packages/agent`** runs the agent. It exports `createAgent({ db, model, definitions })`, `createModels(env)`, `createPhotoCheck({ db, storage, findCutout, model })`, the types to define a kind of **Agent run**, and the kinds that exist: `createBrandKitRun({ storage })`.
- **`packages/storage`** keeps files in S3-compatible object storage (ADR 0013). It exports `createStorage(config)`, `setUpBucket(config, origin)` and, for tests, `createMemoryStorage()` from `@visora/storage/memory`.
- **`packages/imaging`** is all code that opens an image file (`sharp`). `readUpload(bytes, accepts)` checks an uploaded file and turns an SVG into a PNG. `prepareLogo` (`@visora/imaging/logo`) tells which background a logo suits and makes the one-colour version for the other, and `extractPalette` (`@visora/imaging/palette`) measures the main colours. `isTooDark` (`@visora/imaging/light`) finds photos without enough light. None of them uses AI, and the same files always give the same result. `shrinkForModel` (`@visora/imaging/shrink`) makes the 1024 px copy a vision model gets. `drawPlaceholder` (`@visora/imaging/placeholder`) draws the background of the `stub` image provider. `cutOut` (`@visora/imaging/cutout`) removes the surroundings of a product with a local AI model (ADR 0012). It loads a native module and needs about 1 GB of memory, so use it in the worker only.
- **`packages/design-doc`** is the format of one design (`DesignDoc`), the **Format** presets and the **Layouts**: `createDesign({ layoutKey, content, brand })`. It is plain computation, so the browser, the API and the worker all get the same design. `@visora/design-doc/draw` draws one with Konva, and `@visora/design-doc/png` makes the PNG in the worker. See `docs/layouts.md`.
- **`packages/fonts`** is the font catalogue: `fonts`, `getFont(id)` and `fontIdSchema`, safe for the browser. `textWidth` from `@visora/fonts/text-width` tells how wide a text is without drawing it. `@visora/fonts/fonts.css` gives the fonts to a page, and `fontFiles(id)` from `@visora/fonts/files` gives the same files to a server process that draws text.
- **`packages/ui`** exports components, hooks, lib helpers and `globals.css` through subpath exports, e.g. `@visora/ui/components/button`.
- **`apps/web`** composes everything and holds no domain logic.
- **`apps/worker`** is a small Bun process that wires `jobs` to `agent`. It is the only place with a model API key.

## Dependency injection

Shared packages never read env or create singletons. The app owns configuration and wiring:

1. `apps/web/src/services.ts` builds the singletons: `db = createDb(ENV)`, `auth = createAuth(ENV, db)`, `jobs = createJobQueue(ENV)`, `storage = createStorage(ENV)`. `apps/worker/src/index.ts` does the same for the worker.
2. `apps/web/src/context.ts` builds the oRPC `Context` for each request: `{ db, session, jobs, storage }`.
3. Procedures in `packages/api` receive `db`, `session`, `jobs` and `storage` only through `context`.

New packages follow the same shape. Export a `createX(config, deps)` factory plus a narrow config type (for example `DatabaseConfig` or `AuthConfig`), and wire it in the app that needs it.

## Request flow

- **Client component → API:** `useQuery(orpc.<procedure>.queryOptions())` sends an RPC request to `POST /api/rpc/*`, handled by `app/api/rpc/[[...rest]]/route.ts`. That route builds the context and dispatches to `appRouter`.
- **OpenAPI:** the same router is served as REST, with a reference UI, under `/api/rpc/api-reference`.
- **Auth:** `/api/auth/*` is Better Auth's own handler (`app/api/auth/[...all]/route.ts`).
- **Server components:** they read the session with `auth.api.getSession({ headers: await headers() })` for gating. For data, see `docs/api.md` → "Server-side data".

## Files

The browser talks to the storage server directly; files never pass through a Next.js request body.

```
media.requestUpload   → a signed link to tmp/<brand>/<kind>/<id>, for exactly one type and size
browser               → PUT to that link
media.completeUpload  → check the real content, write brands/<brand>/<kind>/<id>.<ext>,
                        add the media row, delete the temporary file
```

- **The bucket is private.** Rows store keys; every response signs a new link. A view link stays the same for half an hour, so a polling page does not load its images again.
- **Two addresses:** the app uses `S3_ENDPOINT`, and links are signed for `S3_PUBLIC_ENDPOINT`, because a link works only for the host it was signed for.
- **A file never changes under its key.** Store a changed file under a new key, because browsers cache the old one.
- **Uploads nobody completes** are deleted by the storage server after about a day (the `tmp/` rule in `setUpBucket`).
- Never serve an SVG that a user uploaded: it can carry scripts.

## Agent runs

The reasons are in ADR 0002 and ADR 0010. The loop is `packages/agent/src/index.ts`.

```
web:    change agent_run to "queued" and call jobs.enqueueRun(tx, runId)   one transaction
worker: job → continueRun(runId)
          delete the steps of a turn that was never saved
          repeat: one model call → its tools run, each writes an agent_step
                  → save messages, status and a pending approval           one transaction
          stop at: waiting_approval | done | paused | failed
web:    approval.decide or agentRun.resume queues the next job
```

- **All state is in Postgres.** A job can stop anywhere, and the next one continues after the last saved turn. A turn that was not saved runs again, so **running a tool twice must give the same outcome as running it once**.
- **Queue a run only through `enqueueRun(tx, …)`**, in the transaction that sets it to `queued`. Otherwise a crash in between leaves a run that nobody picks up.
- **Jobs of one run never overlap.** A worker that stops hands its jobs back at once. One that is killed is noticed after about 40 seconds. After four retries the run becomes `failed`.
- **Errors:** a quota or credit refusal makes a **Paused run** (`provider_quota`). Other model errors make it `failed`, with the detail in the worker's log. A problem with our own database throws, and the queue retries.
- **A tool that throws does not end the run.** The model reads the message and can correct itself, so write that message for the model. The exception is an error that `isQuotaError` recognises: it makes a **Paused run**, and the turn runs again on resume.
- **A tool can end the run** with `context.fail(code)`, for a reason the user can act on, such as `goal_declined`. The code is one of `agentRunErrors`, which the UI translates.
- **An Approval is asked for only when every other call of that turn worked**, so a tool that saves something and `request_approval` can share one turn.
- **The history is JSON.** The loop turns the images of the first messages into base64 strings before the first call, because bytes would come back broken after an **Approval**.
- **The history only grows.** Never edit, reorder or drop saved messages: Claude rejects a thinking block when anything before it changed.

**The brand kit run** (`packages/agent/src/brand-kit.ts`) calls `prepare_logo`, `extract_palette`, `propose_brand_kit` and `request_approval`. The outputs of the first two stay on their **Agent steps**, in the shapes of `packages/db/src/values/agent.ts`: `brandKit.current` shows them while the agent still reads, and the measured percentages of later colour changes come from there. A proposal is refused, with the reason for the model, when it breaks the schema or when its headings are below 4.5:1 on the main background. The run ends when the user approves (`approval.endsRun`), without another model call. "Baca ulang" starts a new run, which is told what was rejected.

**The campaign run** (`packages/agent/src/campaign.ts`) calls `get_brand_kit` and `get_products`, then `plan_campaign` and `request_approval` in one turn. The rules for a **Plan** are in `docs/product-brief.md` 5.9.

- `plan_campaign` replaces the whole **Plan**. It is refused, with every reason at once, for an unknown product or format, too many items, a publish time in the past, or a fact nobody gave. The model has to quote the seller's words (`goalSays`) for a period and a discount, and the app looks for that quote in the **Goal** and the notes. Every amount in rupiah and every percentage in the texts must come from the product list, the discount or something the seller wrote (`plan-facts.ts`). Claims without a number are only covered by the instructions.
- A rejected **Plan** continues the same run. The model gets the note and the **Plan** as it is now, with the items the seller changed marked (`asset.changed_by_user`).
- `decline_goal` ends the run as `goal_declined`.
- After a rejected **Plan** the model also fills in `reply`: one sentence about what it changed. That is the only text of the model in the agent panel. Every other line there is translated app text, chosen from the tool, the status and the `result` of each **Agent step** (`steps` of `campaign.get`, `apps/web/src/components/campaign/agent-rounds.ts`). A plan the app refused shows as "Memperbaiki rencana", not as an error.
- For now the run ends when the user approves, like the brand kit run.

**Backgrounds** (`packages/agent/src/background.ts`): `createBackgrounds({ db, storage, provider })` turns a scene and the brand palette into a picture. It adds the colours and the rule against text to the prompt itself, and never pays twice for the same request. `createImageProvider(env)` chooses between `stub` and `cloudflare` (ADR 0004). Providers may round the size to a multiple of 16, so a **Layout** scales the picture to cover its box. No run uses it yet: the `generate_background` tool comes with the designs.

**Cut-outs** (`packages/agent/src/cutout.ts`): `createCutouts({ db, storage, cutOut })` finds the cut-out of a product photo, or makes it. It cuts out one photo at a time, so create it once per process. The model file is not in git: `bun run dev` and `bun run test` download it once to `packages/imaging/models`, and the worker image gets it while it is built.

**Photo check** (`packages/agent/src/photo-check.ts`): `media.completeUpload` queues a job for every `product_photo`. The worker measures the light, cuts the product out and shows the photo and the cut-out to `QC_MODEL`. The result is `media.photo_problems`, which `product.list` returns as `checking`, `passed` or `rejected`. It is not an **Agent run**: nobody follows its steps. A failed check is tried three more times. After that a photo that was cut out passes, so an empty credit balance never blocks a seller.

To add a kind of run, write a `RunDefinition` (instructions, first messages, tools, what its **Approval** is about, `maxTurns`) and pass it to `createAgent` in `apps/worker/src/index.ts`. Test it with a scripted `MockLanguageModelV4`, as `packages/agent/tests/loop.test.ts` does; tests never call a real model.

## TypeScript project references

`api`, `auth`, `agent`, `jobs`, `storage`, `imaging`, `design-doc`, `fonts` and `db` are composite projects that export `.ts` source directly. `apps/web` references `packages/api`, and its `build` and `check-types` scripts run `tsc -b ../../packages/api` first; `apps/worker` does the same with `agent` and `jobs`. A type error inside a package therefore surfaces as a failure of the app's checks too, so read the first error in the output.

Path aliases in `apps/web`:

- `@/*` → `apps/web/src/*`
- `@visora/ui/*` → `packages/ui/src/*`

## Conventions

- File names are kebab-case (`sign-in-form.tsx`).
- Client components start with `"use client"`. Pages stay server components unless they need client hooks. Put the interactive part in a sibling client component, as `dashboard/page.tsx` does with `dashboard.tsx`.
- Next config enables `typedRoutes` (links and `redirect()` targets are type-checked) and the React Compiler, so leave out manual `useMemo` and `useCallback` unless you have measured a need.
