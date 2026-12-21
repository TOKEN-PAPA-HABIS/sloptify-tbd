# AGENTS.md

Standing context for every agent (Claude Code, Codex, Cursor, Hermes) working in this repo. `CLAUDE.md` is a symlink to this file, so edit only `AGENTS.md`.

**The app** (working name: `sloptify-tbd`) is an AI agent that turns a campaign goal into brand-consistent visual assets, with a human approving each step. It is a Bun + Turborepo monorepo scaffolded from Better-T-Stack. `GLOSSARY.md` is the source of domain vocabulary: name domain concepts exactly as it does. Both the name and the `@sloptify-tbd/*` package scope are placeholders that will be renamed (see `docs/known-gaps.md`).

## Workspace map

| Workspace         | Role                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| `apps/web`        | Next.js 16 app. A thin shell for routing, pages, client components and wiring (`services.ts`, `context.ts`). |
| `packages/api`    | oRPC router and procedures. **All business logic and DB access live here.**                                  |
| `packages/db`     | Drizzle schema, relations and migrations, plus the `createDb(env)` factory.                                  |
| `packages/auth`   | Better Auth config, exposed as the `createAuth(env, db)` factory.                                            |
| `packages/ui`     | Shared shadcn primitives (style `base-lyra`, built on **Base UI**) and `globals.css`.                        |
| `packages/config` | Shared `tsconfig.base.json`.                                                                                 |

Read `docs/architecture.md` before you add a workspace, move code between packages, or change how packages depend on each other.

## Commands

Scripts live in the root and workspace `package.json` files, so read those for the full list. The day-to-day loop:

```sh
bun install            # also runs varlock codegen (postinstall)
bun run db:start       # local Postgres 18 via docker compose
bun run dev            # web on http://localhost:3001
bun run check          # oxlint + oxfmt --write
bun run check-types    # tsc across all workspaces
```

A change is **done** when `bun run check` and `bun run check-types` both pass and you have exercised the change in the running app.

## Hard rules

- **Bun only.** Use `bun add` and `bun x`. A dependency shared by more than one workspace gets its version in the root `workspaces.catalog` and is referenced as `"catalog:"`.
- **Logic lives in `packages/api`.** Every read and write from the UI goes through an oRPC procedure. Server actions are not used in this repo. Pages that need server-side data follow `docs/api.md`.
- **Schema changes ship as migrations.** Run `db:generate`, commit the generated migration, then run `db:migrate`. `db:push` is for throwaway local experiments only, and a merged migration is never edited. See `docs/database.md`.
- **UI is Base UI, not Radix.** Compose with the `render` prop (`<DropdownMenuTrigger render={<Button />}>`), never `asChild`. See `docs/ui.md`.
- **Env goes through Varlock.** Declare variables in `.env.schema` and read them through the generated `ENV`. See `docs/env.md`.
- **Generated files are regenerated, never hand-edited:**
  - `apps/web/src/env.ts` and `packages/db/src/env.ts` (`bun run env:generate`)
  - `packages/db/src/schema/auth.ts` (`bun run auth:generate`)
  - `packages/db/src/migrations/*` (`bun run db:generate`)
- **Next.js 16 differs from your training data.** Before writing Next code, read the relevant guide in `apps/web/node_modules/next/dist/docs/`. `next dev` rewrites `apps/web/AGENTS.md`, so commit that file as it is and keep your own edits out of it.
- **Tests use `bun test`** (ADR 0008), but no tests or `test` task exist yet. The first PR that adds a test also adds the `test` task to `turbo.json` and the root scripts. Until then, validate with the done-criteria above, and never install another test framework.
- **Docs move with the code.** A change to a convention, the workspace layout, a script, an env variable or a gotcha updates the matching `docs/` file (and this file, if a rule changes) in the same PR.

## Docs index

Read the doc that matches the area you are touching:

- `docs/product-brief.md`: what the product does, competition rules and deadlines, and product, AI and infrastructure decisions. Read it before you build or change a product feature.
- `docs/architecture.md`: workspace boundaries, dependency injection, request flow, TypeScript project references.
- `docs/api.md`: adding a procedure or feature end to end, server-side data in pages, OpenAPI.
- `docs/data-model.md`: the domain tables, their relations and the rules behind them (ERD). Read it before you add or change a domain table.
- `docs/database.md`: schema, relations, migrations, local Postgres.
- `docs/auth.md`: sessions on the server and client, protected procedures, regenerating the auth schema.
- `docs/ui.md`: adding shadcn components, Base UI composition, styling and theming.
- `docs/env.md`: adding or changing environment variables.
- `docs/workflow.md`: the skill pipeline, branches, commits, PRs, and the pre-PR checklist.
- `docs/known-gaps.md`: what is missing or stale. Check it before assuming something exists.
- `docs/adr/`: recorded decisions. Read the ADRs in your area before you change direction.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `TOKEN-PAPA-HABIS/sloptify-tbd` (use the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles are used verbatim: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` at the root, plus `docs/adr/`. See `docs/agents/domain.md`.
