# 0013. RustFS for object storage

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

Uploads, backgrounds, cut-outs, renders and exports need S3-compatible object storage, locally and in prod. The plan was MinIO, but its repository is archived and its README says it is no longer maintained, so it gets no more security fixes. The free tier of a hosted service would add an outside dependency to the demo.

RustFS 1.1.0 and SeaweedFS 4.59 (both Apache-2.0 and active) passed the same spike with `@aws-sdk/client-s3`: private bucket, bucket CORS, presigned upload and download, expired and anonymous requests rejected, data kept across a restart.

## Decision

- **RustFS** runs as one container in Docker Compose, locally and in prod, pinned to an exact version. This replaces MinIO in ADR 0001; the rest of that ADR stands.
- The container's S3 port binds to `127.0.0.1`, where Caddy proxies the storage subdomain in prod. The admin console is not published.
- `packages/storage` uses only standard S3 calls and reads the endpoint, region, bucket and credentials from env. It takes two endpoints: an internal one for the app and worker, and a public one for signing browser URLs, because a presigned URL is only valid for the host it was signed for.
- The S3 client sets `requestChecksumCalculation: "WHEN_REQUIRED"`. With the SDK's default, presigned browser uploads failed with a 400 on both servers.
- The database stores object keys, never URLs.

## Consequences

- Moving to Tigris, R2 or another S3 service needs new env values, a copy of the existing objects and CORS on the new bucket, but no code change. None of them has been tried yet.
- RustFS is young and publishes security fixes often. Most concern multi-user policies we do not use, but check its advisories before submission. The access and secret keys must be set, never left at the defaults.
- Files live on the VPS and are not covered by the daily `pg_dump`.

## Alternatives considered

- **SeaweedFS**: passed every check, but needs a separate config file and used about 140 MB of RAM against 40 MB.
- **Garage**: AGPL-3.0, and not tried.
- **Tigris**: hosted, with 5 GB free per month. The fallback if the VPS runs short of disk, not tried.
- **MinIO's last image**: works today, but receives no security fixes.
