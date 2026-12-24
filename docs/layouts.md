# Designs and Layouts

How one **Asset** is described in data, and how to add a **Layout**. The code is in `packages/design-doc`; the reasons are in ADR 0003, 0011 and 0014.

## The design format

```
content (text, photo, background) ─┐
                                   ├─► Layout ─► DesignDoc ─► canvas in the browser, PNG on the server
brand kit (palette, fonts, logos) ─┘
```

`createDesign({ layoutKey, content, brand })` makes a `DesignDoc` (`src/schema.ts`). It holds the canvas size, the content it was made from, and `layers`: images, shapes and texts from back to front, in pixels.

- **To change a design, make it again** with `{ ...doc.content, copy }`, another photo or another `layoutKey`. Never edit the layers by hand: a new headline moves everything below it.
- **Colours are palette roles and fonts are `heading` or `body`.** Look them up in the **Brand kit** version of the **Campaign**. The logo is stored as "the one for dark" or "the one for light" and comes from there too.
- **Images are Media ids.** Whoever draws the design makes the links.
- **Lines are already broken.** Draw `lines` as they are and never wrap them again. They are computed from `@visora/fonts/text-width`, a table of character widths, so the browser and the server cannot disagree.
- **`fits: false`** means the text is too long at the smallest size. All its words are still there, possibly over other elements. Show a warning; the **Brand check** has to fail it.
- Saved designs must stay readable. A change that breaks old ones raises `version` and converts them.

## Draw a design

`drawDesign(doc, { brand, imageFor })` from `@visora/design-doc/draw` turns a design into Konva nodes, one for each layer. Everything that shows a design goes through it:

- **In the browser**: `components/design-canvas.tsx` in `apps/web` shows a design that cannot be edited. It loads the fonts and images first, because a canvas does not wait for them. Import `draw` with a dynamic `import()` in an effect, so that Konva stays out of the server's bundle.
- **On the server**: `renderPng(doc, { brand, readImage })` from `@visora/design-doc/png` gives the PNG, in about 0.1 s. It loads the native module `skia-canvas`, so use it in the worker only, never in code that Next.js bundles.

The two differ only in the smoothing of edges, and in emoji: the server draws them with Noto, a browser with the emoji of the device.

## Formats

The four presets and their margins are in `src/formats.ts`. No text is smaller than `MIN_TEXT_SIZE` (28 px).

## Add a Layout

1. Copy `src/layouts/feed-photo.ts` to `src/layouts/<key>.ts`. Name the key `<format>-<what it is>`, for example `story-photo`.
2. Set `format`, `photo` (does it show a product photo?) and `description`. The agent chooses by the description, so say in English what it looks like and when it suits.
3. Write `arrange`. It returns layers from back to front, built with the functions below.
4. Add it to `layouts` in `src/index.ts`.
5. Look at it on `/design`, at the bottom: it appears there by itself, in two brands and with short, long and too long text.
6. Run `bun test` in `packages/design-doc`. Every registered **Layout** is tried with short, long and missing text in all 30 fonts, with a tall and a wide photo and logo. Its texts also have to be readable (4.5:1) on a completely white and a completely black picture. You do not write a test for it.

| Function                                | Gives                                                                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `canvas`, `safe`                        | The whole canvas, and the part inside the margins. Texts, logo, photo and button stay inside `safe`                |
| `background(role)`                      | A plain colour with the generated picture over it. The picture can be missing, so it must look good without        |
| `fill(box, role, { opacity, fade, … })` | A rectangle. With `fade` it is shade: put it between the background and a text                                     |
| `text(slot, { … })`                     | A text as large as `width` × `height` and `sizes` allow                                                            |
| `button({ … })`                         | The call to action. Its text gets the colour that reads best on the button                                         |
| `logo("dark" or "light", box)`          | The logo version for that kind of background                                                                       |
| `photo(box)`                            | The cut-out product, as large as the box allows                                                                    |
| `stack(blocks, { top or bottom, gap })` | The blocks under each other. Empty ones take no space, and `top` and `bottom` of the result tell you where it ends |
| `readableOn(role)`                      | The palette role that reads best on that colour                                                                    |

Good to know:

- A function returns `[]` when the **Asset** has no such text or photo, so you need no conditions. Let the photo take the space that is left, as the example does.
- Only `headingOnDark` on `mainBackground` is known to be readable when the agent proposed the kit. For text on any other colour, use `readableOn`.
- Use no colours of your own: it has to work for a brand with a pale pink palette too.
- A key is stored in **Assets**, so never rename or remove a released one.
