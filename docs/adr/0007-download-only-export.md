# 0007. Export is download only

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

The design offers export to Google Drive, a ZIP download, and auto-posting to Instagram. Auto-posting is out of the MVP. For Drive, a Google service account cannot upload into a personal Gmail Drive because it has no storage quota (shared drives need Google Workspace), and per-user OAuth depends on Google sign-in, which is itself "if time allows".

## Decision

- Export produces a PNG per approved **Asset**, or a ZIP of all approved assets in a **Campaign**.
- The worker builds the file, stores it in object storage, and the browser downloads it through a presigned URL.
- Only approved assets can be exported, enforced in the export tool, not only in the UI.
- Google Drive export is on hold.

## Consequences

- Export has no third-party dependency that can fail during judging.
- The export step is still a real file-writing tool call that the agent log shows.
- Users move files to their own storage or social apps by hand.

## Alternatives considered

- **Drive through a service account**: impossible for personal Gmail accounts.
- **Drive through one team-owned account's OAuth refresh token**: works, but every user's exports land in the team's Drive, which is odd for a real product.
- **Drive through per-user OAuth**: depends on Google sign-in and a verified consent screen; revisit after the MVP.
