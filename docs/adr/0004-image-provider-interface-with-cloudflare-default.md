# 0004. Image generation behind a provider interface, defaulting to Cloudflare Workers AI

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

Claude cannot generate images, so backgrounds need a separate provider. The team has no paid image budget yet, offline development needs a free option, and the best model for the brand's look is unknown until a quality spike is run. Gemini image generation needs billing on a Google Cloud project; a personal Gemini subscription does not include API access.

## Decision

- Background generation goes through one `ImageProvider` interface. `IMAGE_PROVIDER` and `IMAGE_MODEL` select the adapter and model.
- Three adapters:
  - `stub`: a deterministic, text-free gradient or shapes from the brand palette, for offline dev and tests;
  - `cloudflare`: Workers AI, the default for dev and prod, starting with `flux-2-klein-4b` (free tier of 10,000 Neurons/day, about 95 images/day);
  - `gemini`: optional, used only once billing is topped up.
- Generated backgrounds are cached by prompt hash.

## Consequences

- Switching models or providers is an env change, not a code change.
- Dev never needs a paid key, and the demo account can use a stronger model (e.g. `flux-2-klein-9b`) through env alone.
- The free daily Neuron budget caps image generation; the cache and the **Quota** keep the demo inside it.
- The default model is locked only after the quality spike, before the asset approval gate is built.

## Alternatives considered

- **Gemini as the only provider**: good quality, but blocked on billing, and ties the product to one vendor.
- **Self-hosted models**: no GPU on the VPS.
- **Other hosted APIs (Replicate, fal, OpenAI)**: paid from the first image. Each can be added later as another adapter.
