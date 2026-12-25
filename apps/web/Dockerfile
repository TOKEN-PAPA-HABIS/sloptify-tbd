# Builds two images: the web app (the last stage) and, with `--target worker`, apps/worker.
FROM node:26-slim AS install
COPY --from=oven/bun:1.4.5 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app

COPY . .
RUN --mount=type=secret,id=web_env,target=/app/apps/web/.env.local --mount=type=cache,target=/root/.bun/install/cache bun install \
  # Files for macOS and Windows, 220 MB in both images.
  && rm -rf node_modules/.bun/onnxruntime-node*/node_modules/onnxruntime-node/bin/*/darwin node_modules/.bun/onnxruntime-node*/node_modules/onnxruntime-node/bin/*/win32

# Its own stage, so the 170 MB are downloaded again only when these files change.
FROM oven/bun:1.4.5-slim AS cutout-model
WORKDIR /imaging
COPY packages/imaging/src/cutout-model.ts src/
COPY packages/imaging/scripts/download-model.ts scripts/
RUN bun scripts/download-model.ts

# The worker runs from source, so it needs no build.
FROM oven/bun:1.4.5-slim AS worker
# The brand fonts have no emoji; without a system font for them, a design would show empty boxes.
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig-config fonts-noto-color-emoji && rm -rf /var/lib/apt/lists/*
WORKDIR /app/apps/worker
ENV NODE_ENV=production
COPY --from=install /app /app
COPY --from=cutout-model /imaging/models /app/packages/imaging/models
USER bun
CMD ["bun", "src/index.ts"]

FROM install AS builder
ENV NODE_ENV=production
RUN --mount=type=secret,id=web_env,target=/app/apps/web/.env.local cd apps/web && bun run build && rm -f .next/standalone/.env* .next/standalone/apps/web/.env*
# standalone output excludes public/; ensure it exists so the runner copy never fails
RUN mkdir -p apps/web/public

FROM node:26-slim AS runner
# An SVG logo with live text needs some font to become a PNG; without any, the text disappears.
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig-config fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public
# auto-load needs the Varlock CLI and its installed dependencies.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/web/.env.schema ./apps/web/.env.schema

ENV HOSTNAME=0.0.0.0
ENV PORT=3001
EXPOSE 3001

WORKDIR /app/apps/web
# Run as the image's unprivileged user, as the official Node.js images recommend
USER node
CMD ["node", "--import", "varlock/auto-load", "server.js"]
