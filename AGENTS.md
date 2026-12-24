# AGENTS.md

Standing context for every agent (Claude Code, Codex, Cursor, Hermes) working in this repo. `CLAUDE.md` is a symlink to this file, so edit only `AGENTS.md`.

**Visora** is an AI agent that turns a campaign goal into brand-consistent visual assets, with a human approving each step. It is a Bun + Turborepo monorepo scaffolded from Better-T-Stack. `GLOSSARY.md` is the source of domain vocabulary: name domain concepts exactly as it does. Code and packages use the lowercase `visora` (`@visora/*`).

## Workspace map

| Workspace             | Role                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `apps/web`            | Next.js 16 app. A thin shell for routing, pages, client components and wiring (`services.ts`, `context.ts`). |
| `apps/worker`         | Bun process that runs queued **Agent runs**. Wiring only.                                                    |
| `packages/api`        | oRPC router and procedures. **All business logic and DB access for the UI live here.**                       |
| `packages/agent`      | The agent loop, its tools and prompts, and the model registry (AI SDK).                                      |
| `packages/jobs`       | The pg-boss queue between the web app and the worker.                                                        |
| `packages/storage`    | Private files in S3-compatible object storage: signed links, read, write, delete.                            |
| `packages/imaging`    | Everything that opens an image file (`sharp`).                                                               |
| `packages/design-doc` | The format of one design, the **Layouts**, and the text fitting.                                             |
| `packages/fonts`      | The font catalogue a **Brand kit** chooses from, with the files for the browser and the server.              |
| `packages/db`         | Drizzle schema, relations and migrations, plus the `createDb(env)` factory.                                  |
| `packages/auth`       | Better Auth config, exposed as the `createAuth(env, db)` factory.                                            |
| `packages/ui`         | The design system: tokens in `globals.css` and shadcn components (style `base-mira`, built on **Base UI**).  |
| `packages/config`     | Shared `tsconfig.base.json`.                                                                                 |

Read `docs/architecture.md` before you add a workspace, move code between packages, or change how packages depend on each other.

## Commands

Scripts live in the root and workspace `package.json` files, so read those for the full list. The day-to-day loop:

```sh
bun install            # also runs varlock codegen (postinstall)
bun run db:start       # local Postgres 18 via docker compose
bun run storage:start  # local file storage (RustFS) and its bucket
bun run dev            # web on http://localhost:3001, and the worker
bun run check          # oxlint, oxfmt --write, /design gallery is complete
bun run check-types    # tsc across all workspaces
bun run test           # bun test in every workspace that has tests; needs db:start and storage:start
```

A change is **done** when `bun run check`, `bun run check-types` and `bun run test` pass and you have exercised the change in the running app.

## Hard rules

- **Bun only.** Use `bun add` and `bun x`. A dependency shared by more than one workspace gets its version in the root `workspaces.catalog` and is referenced as `"catalog:"`.
- **Logic lives in `packages/api`.** Every read and write from the UI goes through an oRPC procedure. Server actions are not used in this repo. Pages that need server-side data follow `docs/api.md`.
- **Schema changes ship as migrations.** Run `db:generate`, commit the generated migration, then run `db:migrate`. `db:push` is for throwaway local experiments only, and a merged migration is never edited. See `docs/database.md`.
- **UI is Base UI, not Radix.** Compose with the `render` prop (`<DropdownMenuTrigger render={<Button />}>`), never `asChild`.
- **Style with design tokens.** Colours, text sizes and radii come from `packages/ui/src/styles/globals.css`, which follows Figma. Tailwind's own palette and scale are removed, so `bg-red-500` or `text-3xl` silently does nothing, and `text-xs` is 11 px. Build from `packages/ui` components, and read `docs/ui.md` before you write any UI.
- **Every visible string is translated.** Add it to both `apps/web/src/messages/id.json` and `en.json`, and read it with `next-intl`.
- **Env goes through Varlock.** Declare variables in `.env.schema` and read them through the generated `ENV`. See `docs/env.md`.
- **Generated files are regenerated, never hand-edited:**
  - `src/env.ts` in `apps/web`, `apps/worker` and `packages/db` (`bun run env:generate`)
  - `packages/db/src/schema/auth.ts` (`bun run auth:generate`)
  - `packages/db/src/migrations/*` (`bun run db:generate`)
- **Next.js 16 differs from your training data.** Before writing Next code, read the relevant guide in `apps/web/node_modules/next/dist/docs/`. `next dev` rewrites `apps/web/AGENTS.md`, so commit that file as it is and keep your own edits out of it.
- **Tests use `bun test`** (ADR 0008), never another framework. Test the logic in `packages/*` by calling oRPC procedures as a signed-in user against a real Postgres. See `docs/api.md`.
- **Docs move with the code.** A change to a convention, the workspace layout, a script, an env variable or a gotcha updates the matching `docs/` file (and this file, if a rule changes) in the same PR.

## Docs index

Read the doc that matches the area you are touching:

- `docs/product-brief.md`: what the product does, competition rules and deadlines, and product, AI and infrastructure decisions. Read it before you build or change a product feature.
- `docs/architecture.md`: workspace boundaries, dependency injection, request flow, how files are uploaded and served, how an **Agent run** executes, TypeScript project references. Read it before you touch files, `packages/agent`, `packages/jobs` or `apps/worker`.
- `docs/api.md`: adding a procedure or feature end to end, contracts, error codes, placeholder data for screens, tests, server-side data in pages, OpenAPI.
- `docs/layouts.md`: the design format and how to add a **Layout**. Read it before you touch `packages/design-doc` or anything that draws, edits or checks an **Asset**.
- `docs/data-model.md`: the domain tables, their relations and the rules behind them (ERD). Read it before you add or change a domain table.
- `docs/database.md`: schema, relations, migrations, local Postgres.
- `docs/auth.md`: sessions on the server and client, protected procedures, regenerating the auth schema.
- `docs/ui.md`: the design system. Read it before you build a screen from Figma, use a token, add a component, write a form or add UI text.
- `docs/env.md`: adding or changing environment variables.
- `docs/deploy.md`: the staging site: updating it, its settings and its containers.
- `docs/workflow.md`: team roles, how backlog rows become issues, the skill pipeline, branches, commits, PRs, and the pre-PR checklist.
- `docs/known-gaps.md`: what is missing or stale. Check it before assuming something exists.
- `docs/adr/`: recorded decisions. Read the ADRs in your area before you change direction.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `TOKEN-PAPA-HABIS/visora` (use the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles are used verbatim: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` at the root, plus `docs/adr/`. See `docs/agents/domain.md`.
