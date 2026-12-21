# 0003. AI makes text-free backgrounds only; everything else is composed in code

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

The product's differentiator is "anti AI slop". Image models garble lettering, drift from brand colours and fonts, and alter real products (labels, logos, shapes) when asked to edit a photo. Sellers need their real product and readable prices on every asset.

## Decision

- The image model produces **only text-free backgrounds**, with a "no text, no letters" negative prompt and a vision check that rejects backgrounds containing text.
- Text, logo and colours are rendered by our code from the **Brand kit**, into a layered design document per **Asset**.
- Product photos are **cut out and composited** onto the generated background. Product pixels are never edited by AI, so studio product photos need only text-to-image.
- Element positions come from a fixed set of **Layouts** per **Format**, provided by the app. The agent picks one and the user may switch it. There is no user-facing template system.

## Consequences

- No garbled text can reach an **Asset**, and the **Brand check** can verify contrast, text size and palette deterministically.
- Assets stay editable, because the layered document is the source and the PNG is a render of it.
- Visual variety is bounded by the Layouts we build, so each new **Format** needs Layout work before the agent can use it.
- Effects that need the model to "see" the whole design (text integrated into a scene, product relit by AI) are out of reach.

## Alternatives considered

- **Generate the finished image, text included**: the cheapest path, and exactly the slop the product exists to avoid.
- **AI image editing for product photos**: can change the product's label, logo or colour.
- **Agent-placed elements with no Layouts**: the agent writes coordinates freely. Flexible, but text collides with the product and logos get cropped, which defeats the readability promise.
- **User-editable templates**: a second editing surface the MVP cannot afford, and not in the design.
