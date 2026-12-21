# 0009. i18n without a URL locale prefix; English identifiers and paths

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

The design supports Indonesian and English. The app sits behind sign-in, so there are no public pages to index per language. Users also need content (captions, asset text) in a language that can differ from the UI language.

## Decision

- Use **`next-intl` 4.x**. The display locale comes from a cookie and the user's preferences, and URLs carry **no locale prefix** (`/campaigns/123`, not `/id/campaigns/123`).
- Route paths and code identifiers are English. Indonesian appears only in i18n messages.
- Display language and content language are separate settings. Content language defaults from the user's preference and can be overridden per **Campaign**.

## Consequences

- Links are stable across languages and can be shared between users with different display languages.
- Locale-specific SEO is not possible, which does not matter behind sign-in.
- Server components must read the locale from the cookie, not from route params.
- `GLOSSARY.md` is the single English vocabulary; UI copy maps to it in the messages.

## Alternatives considered

- **Prefix routing (`/id/...`, `/en/...`)**: next-intl's default, useful for public SEO pages, but adds a route segment to every page for no benefit here.
- **Indonesian paths and identifiers**: matches the UI copy, but mixes languages in code and breaks when the English UI is shown.
