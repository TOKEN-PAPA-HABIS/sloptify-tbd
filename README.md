# Visora

> An AI agent that turns a campaign goal into brand-consistent visual assets, with a human approving each step. See `docs/product-brief.md`.

A full-stack TypeScript monorepo: Next.js 16, oRPC, Drizzle on PostgreSQL, Better Auth and shadcn/ui (Base UI), run with Bun and Turborepo. It was scaffolded from [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack).

## Quick start

Requires Bun 1.4+, Node 26 (`.nvmrc`) and Docker.

```sh
bun install
bun run db:start                      # Postgres 18 on :5432
cp apps/web/.env.example apps/web/.env   # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
bun run storage:start                 # file storage (RustFS) on :9000
bun run db:migrate                    # creates the tables
bun run dev                           # http://localhost:3001
```

## Where to read next

- **`AGENTS.md`**: the standing rules and the map of the repo, for humans and coding agents alike.
- **`docs/`**: one guide per area (architecture, API, database, auth, UI, env, workflow).
- **`docs/workflow.md`**: how work moves from an issue to a merged PR.
- **`GLOSSARY.md`** and **`docs/adr/`**: domain vocabulary and recorded decisions.
