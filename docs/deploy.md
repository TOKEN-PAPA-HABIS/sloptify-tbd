# Deploy

The rules for production are in `docs/product-brief.md` 9 and ADR 0001. Production is not set up yet. This file covers **staging**.

## Staging

`https://visora-staging.rugefx.dev` is a preview for the team, on the owner's VPS. It runs the production build with its own database, and it is the only production build that shows the `/design` gallery. One shared username and password protect the whole site; ask the lead for them.

| Part          | Where                                                                                                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checkout      | `/opt/apps/visora-staging`, separate from any development checkout                                                                                                                                                            |
| Containers    | `docker-compose.staging.yml`: `web` on `127.0.0.1:3101`, `worker`, `migrate` (one-shot: migrations and storage bucket), `postgres`, `rustfs` on `127.0.0.1:3102`                                                              |
| Settings      | `.env` (`POSTGRES_PASSWORD`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`), `apps/web/.env` and `apps/worker/.env` (`ANTHROPIC_API_KEY`, `AGENT_MODEL`, `QC_MODEL`, `CLOUDFLARE_*`; optional) in that checkout, all git-ignored |
| HTTPS, access | In `/etc/caddy/Caddyfile`: `visora-staging.rugefx.dev`, with `basic_auth`, and `visora-staging-files.rugefx.dev` for the files, without it. Cloudflare proxies both                                                           |

### Update it

Staging does not follow `main` by itself yet. On the VPS:

```sh
cd /opt/apps/visora-staging
git switch main && git pull
docker compose -f docker-compose.staging.yml up -d --build
```

New migrations run before the web and worker containers start. If one fails, neither starts; read `docker compose -f docker-compose.staging.yml logs migrate`.

### Object storage

Browsers upload and load images straight from RustFS, so it has its own subdomain, `visora-staging-files.rugefx.dev`, proxied by Caddy to `127.0.0.1:3102`. Leave `basic_auth` off that site: it would break the signed links, and the bucket is private anyway. `apps/web/.env` needs:

- `S3_ENDPOINT=http://rustfs:9000` and `S3_PUBLIC_ENDPOINT=https://visora-staging-files.rugefx.dev`;
- `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` with the same values as in `.env`. Generate the secret; never use the local defaults on a server.

Cloudflare may stay on for this subdomain: files are stored as `Cache-Control: private`, so it does not cache them. Do not add a cache rule for it, because a cached file would outlive its signed link.

### Good to know

- `@public` variables such as `DESIGN_GALLERY` and `BETTER_AUTH_URL` are fixed when the image is **built**. After you change one in `apps/web/.env`, rebuild; a restart is not enough.
- `apps/web/Dockerfile` builds both images. The worker is its `worker` stage and runs from source with Bun.
- The worker gets `DATABASE_URL` from `POSTGRES_PASSWORD`, so that password has to be safe in a URL (letters and digits). Its storage settings come from the same `.env`.
- Stopping the worker gives running **Agent runs** 20 seconds. After that they go back to the queue, and the new container continues them.
- Staging data is disposable. Never put real customer data or production API keys there.
