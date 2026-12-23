# Deploy

The rules for production are in `docs/product-brief.md` 9 and ADR 0001. Production is not set up yet. This file covers **staging**.

## Staging

`https://visora-staging.rugefx.dev` is a preview for the team, on the owner's VPS. It runs the production build with its own database, and it is the only production build that shows the `/design` gallery. One shared username and password protect the whole site; ask the lead for them.

| Part          | Where                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------- |
| Checkout      | `/opt/apps/visora-staging`, separate from any development checkout                        |
| Containers    | `docker-compose.staging.yml`: `web` on `127.0.0.1:3101`, `migrate` (one-shot), `postgres` |
| Settings      | `.env` (`POSTGRES_PASSWORD`) and `apps/web/.env` in that checkout, both git-ignored       |
| HTTPS, access | The `visora-staging.rugefx.dev` site in `/etc/caddy/Caddyfile`, with `basic_auth`         |

### Update it

Staging does not follow `main` by itself yet. On the VPS:

```sh
cd /opt/apps/visora-staging
git switch main && git pull
docker compose -f docker-compose.staging.yml up -d --build
```

New migrations run before the web container starts. If one fails, `web` does not start; read `docker compose -f docker-compose.staging.yml logs migrate`.

### Good to know

- `@public` variables such as `DESIGN_GALLERY` and `BETTER_AUTH_URL` are fixed when the image is **built**. After you change one in `apps/web/.env`, rebuild; a restart is not enough.
- Staging data is disposable. Never put real customer data or production API keys there.
