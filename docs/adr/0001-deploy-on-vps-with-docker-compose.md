# 0001. Deploy on the owner's VPS with Docker Compose

- **Status:** Accepted; MinIO is superseded by 0013
- **Date:** 2026-12-16

## Context

The competition requires a live deployment that judges can reach without friction from submission (6 January 2027) until at least 19 January 2027, and forbids architecture changes after submission. The app needs a long-running worker for the agent loop, a Postgres database, object storage, and a server-side PNG renderer that may use native canvas libraries. The team owner already runs a VPS with Caddy, which also serves as a development machine.

## Decision

Production runs on the owner's VPS as its own Docker Compose project behind the existing Caddy:

- a separate checkout, compose project, `.env` and volumes from any dev setup on the same host;
- the web container binds to `127.0.0.1:3100`, and Postgres and MinIO are not published to the host;
- a GitHub Actions job deploys every merge to `main` over SSH (`git pull`, `docker compose up -d --build`, then migrations as a one-shot service).

## Consequences

- The dev compose setup and the prod stack share one toolchain, so what runs locally is what runs in prod.
- Native canvas libraries, long-running processes and plain `pg` connections work without refactoring.
- The host is a single point of failure, and the owner is responsible for backups (daily `pg_dump`, last 7 kept) and uptime until 19 January.
- Because the host is also a dev machine, isolation is a hard rule: nothing in dev scripts may touch the prod project.

## Alternatives considered

- **Cloudflare Containers**: runs the existing Docker image, but costs $5/month plus usage and may restart containers at any time, so the worker would need to survive restarts.
- **Cloudflare Workers via OpenNext**: free for the web tier, but needs per-request DB clients through Hyperdrive, WASM-only rendering, a 128 MB memory limit, and the agent rewritten on Cloudflare Workflows. Too much refactoring in the time available.
- **Managed Postgres (Supabase, Neon)**: only needed for the Cloudflare options. Neon's free compute hours would run out before 19 January with a polling worker.

Cloudflare remains on the roadmap, not the competition deployment.
