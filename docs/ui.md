# UI and design system

Figma owns the look (`docs/product-brief.md` 6), `packages/ui/src/styles/globals.css` holds it as **tokens**, and the shadcn components (style `base-mira` on **Base UI**) are adapted to those tokens. ADR 0014 records why.

**`/design`** on the dev server and on staging (`docs/deploy.md`) is the gallery: every token and shared component in both themes, with when to use it, its Figma name and its code, and every **Layout** (`docs/layouts.md`). Look there before you build a screen. Agents can read the same content in `apps/web/src/app/design/`: `catalog.ts` (when to use each component) and `examples/<name>.tsx` (working code to copy). The sign-in and sign-up pages (`apps/web/src/components/auth/`) are the reference for a finished screen: tokens, forms, translations and mobile layout.

## Building a screen

1. Read the Figma frame with `get_design_context` and its screenshot. Take the structure, copy and tokens from it; brief 6.1 lists what Figma still gets wrong.
2. Compose it from `packages/ui`. When a component or variant is missing, see [Adding a component](#adding-a-component).
3. Style with token classes only, and translate each Figma variable with the tables below.
4. Put every visible string, `aria-label` and page title in the messages files ([Text and languages](#text-and-languages)).
5. Check it: 1440 px and 390 px wide, dark and light, Indonesian and English, and keyboard only (each control reachable, focus ring visible). It is done when all of these hold and it matches the Figma screenshot.

## Tokens

Tailwind's own palette, type scale and radii are **removed**: `bg-red-500` or `text-3xl` compiles to nothing and fails silently. If a class has no effect, it is probably outside the design system.

### Colour

Our names are shadcn's, and two of them collide with Figma's. **Figma `text/muted` is `text-subtle-foreground`, not `text-muted-foreground`.**

| Figma variable                              | Class                                                               | Use                                                    |
| ------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------ |
| `bg/canvas`                                 | `bg-background`                                                     | The page                                               |
| `bg/surface`                                | `bg-card`                                                           | Cards, side panels, bars                               |
| `bg/raised`                                 | `bg-popover`                                                        | Menus, dialogs, toasts                                 |
| `bg/muted`                                  | `bg-muted`                                                          | Fields, hover                                          |
| `bg/emphasis`                               | `bg-emphasis`                                                       | Selected item, skeleton, progress track                |
| `text/primary`                              | `text-foreground`                                                   | Main text                                              |
| `text/secondary`                            | `text-muted-foreground`                                             | Supporting text                                        |
| `text/muted`, `text/disabled`               | `text-subtle-foreground`                                            | Placeholders, disabled text and decorative icons       |
| `text/link`                                 | `text-link`                                                         | Links                                                  |
| `border/default`, `border/strong`, `/focus` | `border-border`, `border-border-strong`, `ring-ring`                | Lines and focus                                        |
| `primary/*`                                 | `bg-primary`, `-hover`, `-pressed`, `-accent`, `-subtle`            | The main action; `-accent` for selected icons and text |
| `gate/*`                                    | `bg-gate`, `border-gate-border`, `text-gate-foreground`             | Approval cards                                         |
| `agent/*`                                   | `bg-agent`, `border-agent-border`, `text-agent-foreground`          | Agent messages and steps                               |
| `success/*`, `warning/*`, `danger/*`, …     | `bg-success`, `border-success-border`, `text-success-foreground`, … | A status; `bg-success-solid` for dots and bars         |

- `danger` is a **status** (a failed check). `destructive` is an **action** that deletes something.
- `bg-agent-gradient` and `AgentIcon` (the star) appear only on what the agent is or does. `bg-brand-gradient` appears only on the brand panel. `text-white` is only for text and icons on these two gradients.
- Brand kit colours are user data. Pass them through `style`, never as a token.

### Type, radius, size and shadow

| Class                | Size / line (px) | Use                                                         |
| -------------------- | ---------------- | ----------------------------------------------------------- |
| `text-3xs`           | 9 / 12           | Captions, field hints                                       |
| `text-2xs`           | 10 / 14          | Supporting text, badges, dense rows                         |
| `text-xs`            | 11 / 16          | **Base text**; panel titles add `font-semibold`             |
| `text-sm`            | 13 / 22          | Card and dialog titles (`font-semibold`), opening paragraph |
| `text-base`          | 15 / 24          | Section titles (`font-semibold`)                            |
| `text-lg`, `text-xl` | 20 / 28, 24 / 32 | Page titles                                                 |
| `text-2xl`           | 32 / 40          | Brand panel headline                                        |

- **Radius:** `rounded-sm` 4 (badges, menu items), `rounded-md` 5 (controls), `rounded-lg` 8 (cards, menus), `rounded-xl` 13 (dialogs). Figma calls 5, 8 and 13 `sm`, `md` and `lg`, so match by number.
- **Control height:** 32 px by default, 24 px (`size="sm"`) in panels and toolbars. Rows are 32 px, asset rows 28 px.
- **Icons:** Lucide at `size-3.5` (14 px). `globals.css` sets the 1.25 px stroke, so leave `strokeWidth` alone.
- **Shadow:** only on elements that float; menus, dialogs and toasts use `shadow-lg`. Cards use a border.

### Adding or changing a token

Figma changes first (Bima owns it). Then edit `globals.css` in three places: `:root`, `.dark` and `@theme inline`, with the Figma variable in a comment on the `:root` line. `/design` reads its swatches from that block. Update the table above.

## Components

| Figma                              | Code                                                                 |
| ---------------------------------- | -------------------------------------------------------------------- |
| Button Primary / Secondary / Ghost | `<Button>` / `variant="outline"` / `variant="ghost"`                 |
| Button Danger / Agen               | `variant="destructive"` / `variant="agent"`                          |
| Button size M (32) / S (24)        | default / `size="sm"`; icon only: `size="icon"` / `size="icon-sm"`   |
| Button loading                     | `<Button loading>`, which keeps the label and blocks clicks          |
| Input with label, hint, error      | `FormField` (`apps/web/src/components/form-field.tsx`)               |
| Badge, status dot                  | `Badge`, `BadgeDot`                                                  |
| Banner                             | `Alert`; an `outline` button inside takes the banner's edge colour   |
| Toast                              | `toast` from `sonner`; the `<Toaster>` is mounted in `providers.tsx` |
| Empty state                        | `Empty`                                                              |

One `default` button per view: the action the user came for.

### Base UI, not Radix

Most training data assumes Radix. Base UI composes through `render`: `<DropdownMenuTrigger render={<Button variant="outline" />}>`. It has no `asChild`. Read the component source before you use it in a new way.

A shared component that gets passed to `render` needs `"use client"`, as `button.tsx` has. Without it, a server component renders the button before the trigger adds its label, and the button comes out empty.

### Adding a component

| Kind                                | Location                      | Add with                                                    |
| ----------------------------------- | ----------------------------- | ----------------------------------------------------------- |
| Shared primitive (dialog, table, …) | `packages/ui/src/components/` | `bun x shadcn@latest add <name> -c packages/ui` (from root) |
| App-specific component or block     | `apps/web/src/components/`    | By hand, from the shared primitives                         |

1. Check `packages/ui/src/components/` first. Answer **no** when the CLI offers to overwrite an existing file: those are adapted to Figma.
2. Adapt the new file to the tokens. Stock `mira` assumes Tailwind's defaults, so go through every class: colours map to a token above, `dark:` overrides go (the tokens already switch), text and radius use our scale, and fixed English text such as "Close" becomes a prop.
3. Add it to the gallery: an entry in `apps/web/src/app/design/catalog.ts` and `examples/<name>.tsx`, named after the component's file. The example shows every variant, and the page displays its source, so write it as code to copy. `bun run check` fails while either is missing.
4. Compare it with the Figma page "Komponen" on `/design`, in both themes.

`packages/ui` has no translations and no data access. Text comes in through props.

## Brand fonts

Our own interface uses Geist. A seller's fonts come from the catalogue in `@visora/fonts` and appear only in that seller's designs and previews. `/design` shows all of them.

- Import `@visora/fonts/fonts.css` in the component that shows them, and set `style={{ fontFamily: getFont(id).name }}`. The browser downloads a file only when text on the page uses it, so render the samples of a font picker only while it is open.
- Use only the weights in the font's `weights`; another weight gives a fake bold.
- To add a font: `bun add @fontsource/<id>` in `packages/fonts`, an entry in `src/index.ts`, its lines in `src/fonts.css`, then `bun run widths:generate`. The tests check the licence, the characters and that the digits do not hang below the line (as in Playfair Display and Raleway), which makes prices look broken.
- Never rename or remove an id: saved **Brand kits** refer to it.

## Forms

TanStack Form with a Zod schema, `revalidateLogic()` (validate on submit, then live) and `FormField`. Follow `components/auth/sign-in-form.tsx`:

- The error replaces the hint below the field and says how to fix it.
- A failed submit moves focus to the first invalid field.
- A server error shows in an `Alert` above the fields, and typed values stay.

## Text and languages

`next-intl`, with no locale in the URL (ADR 0009). Indonesian is the source; copy rules are in brief 6.5. `/design` is for developers, so it is English only.

- Messages live in `apps/web/src/messages/id.json` and `en.json`. **Add each key to both files in the same change.** Keys are typed from `id.json`, and `check-types` fails when `en.json` lacks one.
- Client and synchronous server components use `useTranslations("auth")`; async server components and `generateMetadata` use `await getTranslations("auth")`.
- Format dates and numbers with `useFormatter`, not by hand.
- The locale comes from the `visora_locale` cookie (`src/i18n/locale.ts`), default `id`. Sign-in and sign-up set it from `user.displayLanguage`.

## Theming

`next-themes` sets `.dark` on `<html>`; dark is the default. Tokens switch by themselves, so app code needs no `dark:` classes. Tailwind scans `apps/**` and `packages/ui/**` through the `@source` lines in `globals.css`; a new package with classes needs its own line.
