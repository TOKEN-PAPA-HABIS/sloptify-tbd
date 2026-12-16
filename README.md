# sloptify-tbd

> Working name. The product is not yet defined (see `docs/known-gaps.md`).

A full-stack TypeScript monorepo: Next.js 16, oRPC, Drizzle on PostgreSQL, Better Auth and shadcn/ui (Base UI), run with Bun and Turborepo. It was scaffolded from [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack).

## Quick start

Requires Bun 1.4+ and Docker.

```sh
bun install
bun run db:start                      # Postgres 18 on :5432
# create apps/web/.env with DATABASE_URL, BETTER_AUTH_URL, BETTER_AUTH_SECRET (see docs/env.md)
bun run db:migrate                    # see docs/known-gaps.md: no initial migration exists yet
bun run dev                           # http://localhost:3001
```

## Where to read next

- **`AGENTS.md`**: the standing rules and the map of the repo, for humans and coding agents alike.
- **`docs/`**: one guide per area (architecture, API, database, auth, UI, env, workflow).
- **`docs/workflow.md`**: how work moves from an issue to a merged PR.
- **`GLOSSARY.md`** and **`docs/adr/`**: domain vocabulary and recorded decisions.
