# Environment variables (Varlock)

Env is declared in a schema, validated, and typed by [Varlock](https://varlock.dev). Bun's automatic `.env` loading is disabled (`bunfig.toml: env = false`). Varlock loads env through the Next integration (`@next/env` is overridden in the root `package.json`), through `varlock run`, or through `varlock/auto-load`.

## Files

| File                                            | Purpose                                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `apps/web/.env.schema`                          | **The** schema. Every variable is declared here with type and sensitivity decorators. Committed. |
| `packages/db/.env.schema`                       | Imports `NODE_ENV` and `DATABASE_*` from the web schema, for drizzle-kit. Committed.             |
| `apps/web/.env.example`                         | Local-development values to copy into `.env`. Not loaded by Varlock. Committed.                  |
| `apps/web/.env`                                 | Your local values. Git-ignored.                                                                  |
| `apps/web/src/env.ts`, `packages/db/src/env.ts` | GENERATED typed `ENV` (`bun run env:generate`, also run on `postinstall`). Git-ignored.          |

## Reading env

- In app code, import `ENV` from `apps/web/src/env.server.ts` (server-only values) and pass it into factories. Shared packages accept a typed config object (`DatabaseConfig`, `AuthConfig`) and never read env themselves (see `docs/architecture.md`).
- `process.env` appears only in tool configs that run outside the app, such as `drizzle.config.ts`, and in `packages/db/src/testing.ts`, where the optional `TEST_DATABASE_URL` points tests at another Postgres server.
- Variables are sensitive and required by default (`@defaultSensitive=true`, `@defaultRequired=true`). Mark a variable `@public` only when its value is not a secret (origins, public URLs, feature flags). Varlock's dev server scans responses, including client bundles and source maps, for the _values_ of sensitive variables and throws `DETECTED LEAKED SENSITIVE CONFIG` when it finds one. A public value left sensitive trips that check whenever the same string appears in client code, even as a hardcoded literal. `BETTER_AUTH_URL` is `@public` for exactly this reason: `utils/orpc.ts` falls back to `http://localhost:3001` during SSR.

## Adding a variable

1. Declare it in `apps/web/.env.schema` with a `@type` (e.g. `string(minLength=1)`, `url`, `enum(...)`), plus `@public` if needed.
2. Run `bun run env:generate`.
3. If a package needs it, add it to that package's config type and pass it in from `services.ts`. If drizzle-kit needs it, add it to the `pick` list in `packages/db/.env.schema`.
4. Add it to `turbo.json` `globalEnv` if it affects build output.
5. Set it in `docker-compose.yml` if the container needs it. A `@public` value is fixed when the image is built, so changing it needs a rebuild.
6. Add a local-development line to `apps/web/.env.example`, leaving the value empty for secrets.

## Required local values

Run `cp apps/web/.env.example apps/web/.env`, then set `BETTER_AUTH_SECRET` (at least 32 random characters: `openssl rand -base64 32`). The other values already match the compose Postgres and the dev server port.
