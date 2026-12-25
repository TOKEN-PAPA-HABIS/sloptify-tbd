# Product brief

What we are building, for whom, under which competition rules, and the product and infrastructure decisions taken so far. Read this before you work on any product feature. Engineering conventions live in `AGENTS.md` and the other `docs/` files; where this brief and the repo disagree on stack or versions, the repo wins.

Status labels:

- **[DECIDED]**: agreed by the team or owner. Ask before changing it.
- **[PROPOSED]**: a starting design. Refine it freely, but record what changed (ADR or this file).
- **[OPEN]**: not decided yet.

`GLOSSARY.md` defines the domain terms; where this brief and the glossary disagree, the glossary wins. Decisions marked "grill 2026-12-16" come from the owner's grilling session on the original handover, and those marked "domain 2026-12-21" from the glossary session that reconciled the brief with the Figma hi-fi screens. The hard-to-reverse ones are recorded in `docs/adr/` (0001 to 0009).

## 1. Summary

A web app with an **AI agent that turns one campaign goal** (e.g. "12.12 promo, 20% off all iced coffee, starting Friday") **into a set of brand-consistent visual assets in several sizes** (promo banners, Shopee/TikTok Shop listing images, studio product photos, feed/story content).

The differentiator is **anti AI slop**:

- The image model only produces **backgrounds and mood, with no text**. Text, prices and logos are rendered in code onto a fixed set of **Layouts**, so no garbled lettering can appear (ADR 0003).
- Product pixels are never altered by AI. The product is cut out of the user's photo and composited onto a generated background.
- Every asset follows an approved **brand kit**.
- The agent runs **brand QC** (contrast, spelling, off-palette colours, stray text) and fixes failures itself before a human sees the result.

A human holds **three approval gates**: the brand kit, the campaign plan (before any paid image generation), and each asset (before export or scheduling).

Built for the **Software Development Competition, Tech League GDGoC IPB 2026/27**, theme _Agentic Era: Human-AI Collaboration in the Digital Economy_.

## 2. Competition rules and deadlines

### 2.1 Dates (WIB) [DECIDED by the organisers]

| Event                                         | Date                      |
| --------------------------------------------- | ------------------------- |
| **Feature freeze (internal team target)**     | **1 January 2027**        |
| Regular registration closes                   | 4 January 2027            |
| **Submission deadline (locks automatically)** | **6 January 2027, 23:59** |
| Top 5 finalists announced                     | 11 January 2027           |
| Favourite-pick voting (poster on IG)          | 11 to 19 January 2027     |
| Pitch deck deadline (finalists)               | 16 January 2027, 23:59    |
| Final presentation + live demo (Zoom)         | 17 January 2027           |
| Awarding (offline)                            | 30 January 2027           |

After 6 January, **architecture, code and core features must not change**. Only maintenance (e.g. topping up API quota) is allowed. The live deployment must stay up **until at least 19 January 2027**.

### 2.2 Mandatory technical requirements (these are scored)

1. **Not just a chatbot** or prompt-response wrapper.
2. **Real tool calling / action execution**: API calls, DB queries, file reads and writes.
3. **Reasoning and task decomposition**: a high-level instruction is broken into sub-tasks.
4. **Human-in-the-loop**: an approval gate before critical or permanent actions.
5. A complete product (UI + backend), not a raw model or CLI.
6. **Public repo** with a `README.md` holding nine sections: project header, key features, tech stack, system prerequisites, environment variables, getting started, usage example, **demo credentials**, license and acknowledgments.
7. **Live deployment** reachable without friction (or via a demo account).
8. Personal data must be synthetic.
9. AI libraries and tools used must be declared.

### 2.3 Scoring weights

- **Preliminary:** AI agent implementation and human collaboration **25%** · functionality and technical quality (stability, end-to-end video, **repo/README/structure quality**) **20%** · problem and solution value (**sharpness of one primary customer**) **20%** · architecture and stack **15%** · UI/UX and poster **10%** · impact and roadmap **10%**.
- **Final:** **live demo and agent execution 30%** · technical mastery and Q&A (_code ownership_) **25%** · functionality and stability (error handling) **20%** · presentation and pitch deck **15%** · UI/UX **10%**.

Engineering implications:

- **Demo stability beats feature count.**
- Judges smoke-test the public URL themselves (odd input, empty goal, and so on).
- Tool calls and human gates must be **visible** in the UI: the agent panel shows a step log.

## 3. Team [DECIDED]

Team **Token Papa Habis**, Cakrawala University.

| Member                     | Role                                                              |
| -------------------------- | ----------------------------------------------------------------- |
| Bima Turangga Bayu Pratama | Product owner, project manager, UI/UX designer                    |
| Ahmad Zacky                | Lead software developer, system analyst, system architect, DevOps |
| Nawaf Muhammad Fawaz       | Full-stack developer: interviews, sample brand data               |
| Anggara Ramdhan Pramudita  | Full-stack developer: product features and UI                     |

How the team works together is in `docs/workflow.md`.

The proposal's four technical roles are: (1) agent and backend, (2) rendering and QC, (3) frontend and UI, (4) research, QA and paperwork.

## 4. Product

### 4.1 Problem [DECIDED]

Online sellers who make their own content need regular promotional material in many sizes but have no designer. General-purpose AI generators produce generic output, forget brand identity between generations, and often render broken text ("AI slop").

### 4.2 Primary customer [DECIDED, grill 2026-12-16]

- **Pitch and proposal** name one sharp primary customer: _a small online seller who makes their own content without a designer_ (selling on Shopee, TikTok Shop and Instagram). Defined by need, not by sector. Expanding to other brands or agencies is roadmap.
- **UI copy stays neutral**: it never says "UMKM" or similar, so the product reads as professional and is not limited to micro businesses (see 6.4).

### 4.3 Differentiators (must show in the code)

1. **Anti AI slop by design.** The image model only makes text-free backgrounds. Text, price and logo are rendered in code onto **Layouts**. For product photos, the real product is cut out of the user's photo and composited; its shape, label and colour are never changed by AI.
2. **Starts from a goal, not a blank canvas** (unlike Canva Brand Kit / Magic Design, or Stocktree's product-photo focus).
3. **Automatic QC** before a human sees the result, with up to 2 automatic fix attempts.
4. **Stays editable.** Assets are stored as **layered documents (JSON)**, not flat PNGs.

### 4.4 Product name [DECIDED 2026-12-21]

**Visora**, with the "V" logo shown at the top left of the Figma sign-in screen. The repo, package scope (`@visora/*`), compose names and database use the lowercase `visora`. Keep the display name in one constant or config value.

## 5. MVP scope

### 5.1 Five core features [DECIDED]

| #   | Feature                           | What the agent does                                                                                                                                                   | Human role                                                     |
| --- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1   | **Brand kit onboarding**          | Reads the logo, at least 3 **past posts** and the brand profile; proposes palette with colour roles, font pair, logo variants and tone of voice                       | Approve or edit the brand kit (**gate 1**)                     |
| 2   | **Campaign planner**              | Breaks the goal into a **plan**: a summary plus plan items (title, format, main text, optional publish time), each becoming one asset with a caption                  | Approve the plan before paid image generation (**gate 2**)     |
| 3   | **Generate and compose**          | Generates backgrounds via the image model, then composes text, logo and product cut-out onto a **Layout**                                                             | Automatic                                                      |
| 4   | **Brand QC**                      | Checks WCAG contrast (min 4.5:1), minimum text size, copy spelling, off-palette colours, logo placement, stray text in the background (vision); fixes itself up to 2x | Sees a QC score per asset; a failing asset cannot be approved  |
| 5   | **Canvas editor, review, export** | Shows assets side by side, a layered editor, re-runs QC after edits, exports, fills the content calendar                                                              | Approve or reject each asset with a revision note (**gate 3**) |

### 5.2 Asset types

| Asset type                                          | Sizes                | Input                         | Priority          |
| --------------------------------------------------- | -------------------- | ----------------------------- | ----------------- |
| Promo banner (Shopee, TikTok Shop, web)             | 1200x628, 1080x1080  | Campaign goal, brand kit      | **MVP, required** |
| Main listing image (Shopee/TikTok Shop)             | 1080x1080, clean bg  | Real product photo            | **MVP, required** |
| Studio product photo (new background, shadow, mood) | 1080x1080, 1080x1350 | Real product photo            | **MVP, required** |
| Social content (IG feed/story, TikTok thumbnail)    | 1080x1350, 1080x1920 | Goal, brand kit               | **MVP, required** |
| Secondary listing image (benefits, size chart)      | 1080x1080            | Product description and specs | If time allows    |
| Menu (print and digital)                            | A4, 1080x1350        | Product catalogue and prices  | If time allows    |
| Flyer / print poster                                | A4, A3 (300 dpi)     | Goal, brand kit               | If time allows    |

"If time allows" types start only after the four required types and all three gates work end to end.

### 5.3 Deliberately out of the MVP [DECIDED]

- Logo generation from scratch (the most slop-prone). Users must upload a logo; a simple text logo in the brand font is on the roadmap (2026-12-22).
- Auto-posting to Instagram/TikTok. An internal content calendar plus export is enough.
- Video.
- Auto-layout, components and real-time collaboration in the canvas editor (roadmap).
- Google Drive export (on hold, grill 2026-12-16; see 5.4).
- Multiple brands per account (roadmap, see 8.2).
- Carousel posts (several images in one post) (domain 2026-12-21).
- Connecting Instagram, GoFood or other accounts, and any "published / failed to publish" state.
- Palette and font files, and a storage quota, in Media. The brand kit is the only home for palette and fonts.

### 5.4 Agent tools [names DECIDED in the proposal, onboarding tools added 2026-12-22, schemas PROPOSED]

| Tool                  | Purpose                                                                                                                 | Action type         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `get_brand_kit`       | Read the brand kit version pinned to the campaign                                                                       | DB query            |
| `get_products`        | Read the brand's products: names, optional prices, and whether the photo can be used                                    | DB query            |
| `prepare_logo`        | Make the logo variants for dark and light backgrounds (onboarding)                                                      | File write          |
| `extract_palette`     | Read the main colours from the logo and past posts (onboarding)                                                         | Local compute       |
| `propose_brand_kit`   | Save the proposed brand kit: palette roles, fonts and tone (onboarding)                                                 | DB write            |
| `plan_campaign`       | Save the plan: summary, plan items, copy and captions                                                                   | DB write            |
| `request_approval`    | **Stop the agent** and create an approval card in the UI                                                                | Human gate          |
| `generate_background` | Text-free background via the image provider (see 5.7)                                                                   | External API        |
| `render_template`     | Compose background + product cut-out + text + logo onto a **Layout** as a layered document (JSON), then a PNG; store it | File write          |
| `run_brand_qc`        | Contrast, text size, stray text (vision), spelling, off-palette colours                                                 | Local compute + API |
| `export_assets`       | Build a PNG or ZIP of **approved** assets for download                                                                  | File write          |
| `schedule_post`       | Put an approved asset on the calendar at its plan item's publish time                                                   | DB write            |

`render_template` keeps its proposal name, but what it renders is a **Layout**; there is no user-facing template system (ADR 0003).

Every tool input is validated with **Zod**. Export and scheduling accept only approved assets, enforced in the tool code, not just in the prompt or UI.

Export is **download only** (PNG per asset, or a ZIP of all approved assets in a campaign, built by the worker, stored in object storage and served by a presigned URL) [DECIDED, grill 2026-12-16]. Google Drive export is on hold: a service account cannot upload to a personal Gmail Drive, and per-user OAuth is too much setup for the MVP.

### 5.5 Agent flow

```
[User] brand profile + upload logo and >= 3 past posts
   -> [Agent] read logo, posts & profile -> propose brand kit
   -> GATE 1 (approval kind: brand_kit): approve/edit brand kit
[User] write campaign goal
   -> [Agent] get_brand_kit, get_products -> plan_campaign (summary + plan items + captions)
   -> GATE 2 (approval kind: plan): approve/edit plan, or reject with a note (max 2 re-plans)
   -> [Agent] generate_background (parallel) -> render_template -> run_brand_qc
        -> QC failed? auto-fix (max 2x) -> QC again
        -> still failing? cannot be approved: the user edits it, requests a revision, or discards it
   -> GATE 3 (approval kind: asset): review each asset (approve / reject + note)
        -> rejected? agent regenerates ONLY that asset, with the note as input
        -> editing an approved asset voids its approval and re-runs QC
   -> [Agent] export_assets + schedule_post (approved assets only; plan items with a publish time)
```

The UI shows five campaign stages [DECIDED]: **Tujuan → Rencana → Desain → Cek → Ekspor** (goal → plan → design → review → export).

### 5.6 Limits and degradation [DECIDED, grill 2026-12-16]

- **Usage limits**, enforced in `packages/api` (numbers may be tuned):
  - max **6 assets per campaign**
  - a monthly **quota** per account: **5 campaigns** and **60 assets**, reset on the 1st; exports unlimited (domain 2026-12-21, following Figma)
  - the shared judges' demo account resets its quota **daily**, so one judge cannot use it up for the rest
  - max **2 gate-3 revisions per asset**, max **2 re-plans per campaign**
  - max **3 brand kit re-reads ("Baca ulang") per day** in Jakarta time; failed reads do not count (2026-12-22, to be revisited, see 12)
  - provider spend limits stay the last line of defence
- **Quota exhausted**: when an AI provider rejects a request for quota or credit, the run stops in a resumable state and the UI shows the "quota exhausted" state from Figma. It never crashes.
- **Demo safety net**: the demo account holds a campaign already filled up to gate 3, which needs no API calls.
- **Cut order if late**:
  1. the content calendar becomes a simple "scheduled" status on the asset;
  2. the canvas editor stops at its stage 1 (6.3); if even that is late, it shrinks to editing text and swapping the photo.

  The three gates, QC with auto-fix, and the four required asset types are **never cut**.

### 5.7 AI models and providers [DECIDED, grill 2026-12-16]

Model names come from env (`AGENT_MODEL`, `QC_MODEL`, `IMAGE_PROVIDER`, `IMAGE_MODEL`), so dev and prod can use different models. `AGENT_MODEL` and `QC_MODEL` are `vendor:model` strings, e.g. `anthropic:claude-opus-5-5` (ADR 0010).

| Role                              | Prod / demo                              | Dev                    |
| --------------------------------- | ---------------------------------------- | ---------------------- |
| Agent brain                       | Claude Opus 5.5 (`claude-opus-5-5`)      | A cheaper Claude model |
| QC (photos, spelling, stray text) | Claude Haiku 5.5 (`claude-haiku-5-5`)    | Same                   |
| Backgrounds                       | Cloudflare Workers AI, `flux-2-klein-4b` | `stub` or Cloudflare   |

- **Agent loop**: a **hand-written tool-use loop** (no agent framework), so it can stop at gates and be explained to judges. Each turn is one AI SDK `generateText` call, so the vendor can change without touching the loop (ADR 0002, ADR 0010).
- **Image provider**: one `ImageProvider` interface with three adapters, chosen by `IMAGE_PROVIDER`:
  - `stub`: deterministic gradient or shapes from the brand palette, free and text-free, for offline dev;
  - `cloudflare`: the default for dev and prod; the free tier is 10,000 Neurons/day (with Klein 4B about 45 stories or 70 feed posts a day, because a larger picture costs more);
  - `gemini` (`gemini-3.1-flash-image`): optional, only once billing is topped up.

  Claude cannot generate images, which is why a separate provider exists.

- **Studio product photos** use cut-out + generated background + composite, never AI image editing, because editing models can alter the product's label or logo. All four required asset types therefore need only text-to-image.
- **Making a background fit the product photo [DECIDED 2026-12-24, to be checked with more photos]**. Tried with two real photos of drinks: the camera angle decides whether the product looks pasted on. A glass photographed from above seems to float in a scene photographed from the front.
  - The default behind a product photo is a background **without a surface**: blurred light, a plain studio wall, a soft texture. It fits a photo from any angle.
  - A scene with a table or podium is only for a photo taken at eye level. The agent looks at the photo before it chooses, and the app draws a shadow under the product.
  - The upload screen asks for a photo at eye level, not held in a hand, with the whole product visible.
  - Letting the image model redraw photo and scene together looked the most natural, but it changed the product (another straw, a darker layer of coffee), so ADR 0003 stands.
- **Photo check [DECIDED 2026-12-26]**: a product photo that would spoil a design is rejected right after the upload, with the reasons, and the seller takes another one. This replaces the earlier rule to show such a photo whole, in a frame.
  - Reasons to reject: a hand or other body part covers the product or stays in the cut-out; a large part of the product is outside the photo; it is blurry; it is too dark; nothing for sale stands out; the cut-out lost a large part of the product or kept a large part of something else.
  - Clear plastic bags, glasses, bottles, jars, plates and cutlery are fine: many small sellers pack snacks in clear plastic. In 21 test photos, three snacks in clear plastic were cut out well, and the hands in five others were not.
  - The **Product** stays saved with its name and price. Until its photo is replaced, its designs use a **Layout** without a photo: background, texts and logo. The planner prefers products with a usable photo.
  - The app measures the light itself. `QC_MODEL` judges the rest from the photo and its cut-out, for about $0.0005 per photo. When it cannot be reached, a photo that was cut out passes, so a seller is never stuck.
- **Quality spike [DONE 2026-12-24]**: three scenes (café table, studio podium, playful pink) with each model. None drew stray text. **Klein 4B is the default**: good enough for an advert, about 4 seconds, 145 Neurons for a feed post. Klein 9B is slightly richer at ten times the cost (1,435), so the free tier gives only about 7 a day. `flux-1-schnell` costs more than Klein 4B (173) and followed the colours less well, so there is no adapter for it.
- **Credentials and budget**: Anthropic usage runs on the monthly API credits of the owner's Claude Max plan, claimed into one team Console organisation with `prod` and `dev` workspaces, each with its own spend limit and API key (e.g. $60 / $40). Subscription OAuth tokens are never used in the app.

### 5.8 Onboarding and gate 1 [DECIDED 2026-12-22]

- **Brand profile** asks for the name, category, city and main customer, as in Figma. `brand` gains a column for city and one for main customer, and drops `description`.
- **Uploads** have two separate fields, so the app never guesses which file is the logo:
  - **Logo**: exactly one file, required; SVG, PNG, JPG or WebP;
  - **Past posts**: 3 to 10 images; PNG, JPG or WebP.
  - Each file is at most 10 MB. There is no Instagram import.
- **SVG logos** are converted to a PNG (2048 px on the long side) on the server and the SVG is thrown away, because an SVG can carry scripts. Text that was not converted to outlines may show in another font, so the user sees a preview and can upload a PNG instead.
- **Logo on dark and light**: the brand kit keeps two logo variants. The uploaded logo is used on the background it suits. If it is transparent, the app makes a one-colour variant for the other background (a drawing on a solid badge becomes a hole, so it stays readable); if not, the user uploads a second file with "Ganti".
- **Tone of voice** is read from the text inside the past posts plus the brand profile, because captions are not collected.
- **Fonts**: a font cannot be identified for certain from an image. The agent picks the closest of about 30 fonts the app provides. When it is unsure, the UI shows the "Pilih font manual" warning and the user chooses.
- **Readable headings**: the agent may only propose a heading colour with a contrast of at least 4.5:1 on the main background, because the brand check would fail every asset otherwise (2026-12-24).
- **Cost**: the images are shrunk to 1024 px and read once per proposal. Campaigns use the saved brand kit, never the images again.
- **Changes at gate 1** are saved on the proposed version. Once approved, a version never changes, and every later change creates a new one (ADR 0005).
- **"Baca ulang"** rejects the current proposal and creates the next brand kit version, within the daily limit in 5.6.
- **"Isi manual"** (a brand kit filled in without the agent) is in the MVP. It is also the way forward when AI credit runs out.

### 5.9 Campaign planner and gate 2 [DECIDED 2026-12-24]

- **Dates are optional.** A **Goal** without a date gives a **Plan** without a period and without publish times. The agent never makes up a date, and then writes no text that depends on one, such as "last day" or a countdown. With a date in the goal, the agent fills in the period and suggests a publish time per item, in Jakarta time and never in the past. The user can add, change or remove a date on any item. Only an **Asset** with a publish time gets a place in the calendar.
- **An unclear goal** ("promo kopi") still gives a sensible plan; the agent asks no questions. It lists what it assumed, so the user can correct it. A goal that has nothing to do with promotional content is declined with an example of a goal that works.
- **Facts are never invented.** A price comes from the product list and a discount only from the user: the goal, a note or their own edit. The app checks the amounts and percentages in the text when the agent saves the plan, and returns a wrong one to the agent before the user sees it. A claim the user makes ("paling laris se-Bogor") is used, and the assumptions ask them to be sure of it.
- **Items**: as many as the goal asks for, 4 when it does not say, at most 6. The agent uses only the four preset **Formats**. Figma's "Feed 1:1" is the `listing` format.
- **Products**: an item can feature one product from the list, and the user can change it. Without a matching product, or with a rejected photo, the item gets a **Layout** without a photo, and the plan says so.
- **Captions** are written with the plan. The user sees and edits one when editing an item.
- **Changing the plan**: editing, adding or removing an item is saved at once, without AI and without a limit. The chat box and "Minta ubah" do the same thing: they reject the plan with a note, and the agent makes a new one that keeps the user's own edits. At most 2 per campaign (5.6).
- **Quota**: a campaign counts from its first plan. One that never got a plan does not count.

## 6. UI/UX design and copy rules

Figma design: https://www.figma.com/design/rr5aN1acKgBhSBmRuJvJ8a/Token-Papa-Habis
Click-through prototype (29 screens): https://www.figma.com/proto/rr5aN1acKgBhSBmRuJvJ8a/Token-Papa-Habis?node-id=124-6312&starting-point-node-id=124%3A6312

With the Figma MCP, pull screens with `get_design_context` / `get_screenshot` and tokens with `get_variable_defs`. The design is a **reference to adapt** to `packages/ui` (shadcn `base-mira` on Base UI), not to copy pixel for pixel.

### 6.1 Screens

Figma pages include User Flow & Agent, Sitemap, Foundations, Components, Screens 1 to 6, Prototype Demo and Dev Handoff. The hi-fi screens:

1. **Sign-in & brand kit**: sign-in (default, invalid email, Google failed; English variant; mobile; light), onboarding / brand profile, gate 1 (ready to check, reading, unreadable font, approved, empty), brand kit page.
2. **Home, planner (gate 2), campaigns**: the campaign table has a 5-bar Stage column (e.g. "4/5", green when done).
3. **Generate & brand check**, including QC failed and quota exhausted; left panel Assets / Process (agent) / Brand / Templates; toolbar: add format, swap photo, comment.
4. **Review & editor (gate 3)**: edit text, reject with a note, revision, asset rows, collapsed left panel.
5. **Export, calendar** (with publish failed and empty), **media**, **settings** (Preferences: display language and content language).
6. **State catalogue** (toasts, banners, empty states), error pages (404, server down, offline), responsive (1 tablet + 4 mobile), light examples.

Figma shows Google + magic-link sign-in; the code differs (see 7.3). Figma's organisation switcher is a **brand switcher** for the multi-brand roadmap (see 8.2).

Design changes to request from the designer (domain 2026-12-21). These are hidden in the MVP UI, never shown as dead buttons:

- the rail's **Templates** tab: drop it, or turn it into the Layout picker;
- "Connect Instagram Business" in the setup checklist, and Instagram, GoFood and Drive in Settings > Integrations;
- the export options "Schedule to Instagram" and "Google Drive";
- the calendar's "Published / Failed" statuses (use scheduled / posted) and the "failed to publish" and "weekly summary" notifications;
- carousel plan items;
- palette and font files and the storage bar in Media;
- in the editor: comments, collaborator avatars, the play button and "Duplikat";
- screens that still say "BrandJaga" instead of "Visora" (e.g. the home setup checklist and activity log);
- the sign-in feature copy "Visora mempelajari logo, warna, dan font dari feed Instagram Anda" implies a connected Instagram account; past posts are uploaded, so e.g. "…dari logo dan postingan lama yang Anda unggah";
- Media shows Fraunces + Geist while the brand kit says Fraunces + Plus Jakarta Sans;
- onboarding: the Instagram account field and "Ambil 9 postingan" go, and the upload step gets a separate logo field that also takes SVG;
- gate 1: "Dari 8 caption" becomes "Dari 8 postingan", and "8 postingan Instagram" becomes "8 postingan".

Found while building the design system (2026-12-23):

- text contrast, to reach 4.5:1: dark `text/muted` 40% → 50% white; light `text/secondary` 50% → 60% black; light `text/muted` 30% → 55% black; darker light-mode status text on its tint;
- light `bg/muted` equals `bg/canvas` (`#F5F5F5`), so fields and hover disappear on the page. The code adds a field border for now;
- sign-in: email and password fields instead of Google and magic link, a show-password button, and a sign-up screen, which Figma does not have;
- sign-in brand panel: the carousel's slides 2 and 3 mention the Instagram feed. The code shows one static panel;
- sign-in footer: Privacy, Terms and Status link to pages that do not exist. The code leaves them out.

### 6.2 Routes [DECIDED, grill 2026-12-16]

URL paths are English and carry **no locale prefix**: `/sign-in`, `/home`, `/campaigns`, `/campaigns/[id]` (workspace: planner, canvas, review, export), `/brand-kit` (onboarding + gate 1), `/calendar`, `/media`, `/settings`. The sitemap's eight areas map onto these plus the public pages.

### 6.3 Layout [DECIDED]

- **App sidebar** with five items: Home, Campaigns, Brand Kit, Content Calendar, Media. Settings and account sit at the bottom. A new user sees no campaign list.
- **Home**:
  - a goal box ("Mau buat konten apa?") with example chips;
  - pending decisions;
  - the campaign table;
  - the activity log.

  Dense Linear/Figma style: lists and tables, not grids of equal-weight cards.

- **Campaign workspace, Figma-editor style**:
  - a 56 px icon rail on the left (Assets, Process (the agent), Brand; the design's Templates tab is dropped or becomes the Layout picker);
  - a 240 px left panel; its Agent tab holds the chat, agent steps and gate cards, and the panel can collapse;
  - a centre **canvas with every artboard size side by side**; each artboard has a size label, a brand-check badge and Approve/Reject buttons;
  - a compact stage stepper top centre;
  - a 240 px right panel with Design / Layers / Export tabs plus Brand check, text in the asset (headline, subline, CTA), product photo, Layout and brand colours;
  - a floating bottom toolbar: select, move, text, image/logo, zoom, undo/redo, and "Minta revisi" for the selected artboard.

  The agent panel is the single place to prompt the agent.

- **Editor scope** [DECIDED 2026-12-22], built in stages. A stage starts only when the one before it is stable:
  1. **Required**: edit the text (headline, subline, CTA); swap the product photo from Media; pick another Layout; change a text colour within the brand kit palette; re-run the brand check automatically after each edit.
  2. **Next**: text size and weight, undo/redo.
  3. **Only if time is left**: free move and resize. It costs the most, and it lets text collide with the product or crop the logo.

  Seeing assets side by side, approving, rejecting and requesting a revision belong to gate 3, not to the editor, and are always required.

- **Sign-in**: split screen.
  - Left: branding gradient, a preview of the empty app, a headline and three short features.
  - Right: the form, with a 🌐 language picker at the top right.
- **Gate 1**: a plain review page.
  - Left: logo, colours, fonts and tone, each with an Edit button.
  - Right: feed/story previews.

### 6.4 Design tokens [DECIDED]

- **Mode**: **dark is the default**; light uses the same tokens (`next-themes` is already in the repo).
- **Primary**: Dark Azure **`#00638E`**. Dark-mode accent/link `#8CB9CC`. Light soft background: Light Azure `#BFD8E3`.
- **Neutrals**:
  - Onyx `#000000`, `#141414`, `#1C1C1C` (dark backgrounds);
  - Charcoal `#2B2B2B` (borders, inputs);
  - Paper White `#FFFFFF`;
  - the rest of the Figma UI palette (`#F5F5F5`, `#E6E6E6`, `#444444`, `#383838`, `#2C2C2C`, `#1E1E1E`).
- **Branding gradient**: `#000000 → #004A6B → #00638E → #8CB9CC`.
- **Agent gradient**:
  - used **only on agent elements** (rail logo, agent avatar, agent status badge, agent buttons such as "Minta revisi" / "Setujui rencana");
  - diagonal, with a light-blue gradient stroke and **no glow**;
  - disabled agent buttons keep the gradient at lower opacity, not grey.
- **Agent icon**: one solid, sharp-pointed star.
- **Status banners**: calm tint with coloured text, not solid blocks. Buttons inside a banner use the banner's stroke colour.
- **Type**: **Geist** + **Geist Mono**, Figma-UI scale:
  - base text **11 px**;
  - panel titles 11 semibold;
  - small labels 9 px;
  - page titles 20 to 24 px.
- **Radius** 5 / 8 / 13.
- **Sizing**:
  - control heights 24 / 32 px;
  - list rows 32 px;
  - left-panel asset rows 28 px, with 10 px text and 12 px icons.
- **Icons**: 14 px, 1.25 px stroke (empty-state illustrations up to ~21 px).
- **Shadows**: three subtle levels plus a 0.5 px line, only on floating elements (dropdowns, dialogs, toasts, toolbar, the active gate card). Plain cards use borders.
- **Tokens to code [DECIDED 2026-12-23]**: the Figma variables are CSS variables in `packages/ui/src/styles/globals.css`, and components reference them, never raw hex (ADR 0014, `docs/ui.md`).
- The 11 px base may be hard to read in a 720p video. Keep the tokens and record at 110 to 125% browser zoom.

### 6.5 Copy rules [DECIDED]

- Professional but human, active voice, consistently addresses the user as **"Anda"**.
- User-facing text avoids "UMKM", "usahamu", marketing jargon and internal terms ("Brand QC", "Gerbang 2/3", tool or function names). Use "Cek brand", "Perlu persetujuan", "Perlu dicek", "Profil brand".
- Examples:
  - sign-in headline "Konten baru tiap minggu, tampilan brand tetap sama.";
  - "Mau buat konten apa?";
  - "Anda boleh menutup halaman ini. Kami akan memberi tahu saat sudah siap.";
  - "Server kami sedang bermasalah, tetapi data Anda tetap aman."
- Agent chat header: "Agen Visora".
- A brand's own tone (e.g. the demo brand's "pakai 'kamu'") is **brand kit content**, not app copy, so the "Anda" rule does not apply to it.
- Every screen has empty, loading, error and success states.

### 6.6 Internationalisation [DECIDED, grill 2026-12-16]

- **ID/EN**, using **`next-intl` 4.x**.
- The display locale is stored in a cookie and the user's preferences, with no URL prefix.
- The language picker appears on **sign-in** and in **Settings > Preferences**.
- Two separate settings:
  - **display language** (UI);
  - **content language**: the default caption language, overridable per campaign (`campaign.contentLanguage`).
- Code identifiers are English. `GLOSSARY.md` maps each code term to its ID and EN UI copy, e.g. `approval` (kind `plan`) ↔ "Perlu persetujuan rencana".

## 7. Technical stack

### 7.1 In the repo [DECIDED]

The repo is the source of truth for stack and versions: see `package.json`, `bun.lock` and `docs/architecture.md`. When the proposal lists versions, take them from `bun.lock` at submission time.

### 7.2 To add for this product [DECIDED, grill 2026-12-16]

| Need                        | Choice                                                                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Job queue and worker        | **pg-boss** in a separate **`apps/worker`** process (its own compose service, built from the monorepo), queueing in the existing Postgres                                                                                                  |
| Object storage              | **RustFS** locally and in prod, via `@aws-sdk/client-s3`; private buckets and presigned URLs (ADR 0013)                                                                                                                                    |
| i18n                        | `next-intl` 4.x (6.6)                                                                                                                                                                                                                      |
| Test runner                 | **`bun test`** for pure logic: QC rules (WCAG contrast is deterministic), the DesignDoc schema, the run state machine. React components are not tested in the MVP                                                                          |
| AI                          | AI SDK (`ai` + `@ai-sdk/anthropic`, ADR 0010), plus the image provider adapters (5.7)                                                                                                                                                      |
| Editor and PNG render       | `konva` + `react-konva` in the browser, `konva` + `skia-canvas` in the worker (ADR 0011)                                                                                                                                                   |
| Product cut-out             | ISNet on `onnxruntime-node` in the worker (ADR 0012)                                                                                                                                                                                       |
| Brand fonts                 | `@fontsource/*`, the same files in the editor and the worker                                                                                                                                                                               |
| Image processing            | `sharp`: resizing, thumbnails, format conversion                                                                                                                                                                                           |
| Colour maths                | `culori`: WCAG contrast and colour distance for the brand check                                                                                                                                                                            |
| Palette extraction          | Our own count of similar colours (`sharp` + `culori`) on the logo and past posts; the agent then assigns the colour roles. `node-vibrant` prefers bright colours and missed a dark background that covered 78% of a test post (2026-12-23) |
| Editor state, undo and redo | `zustand` + `zundo`                                                                                                                                                                                                                        |
| ZIP export                  | `fflate`                                                                                                                                                                                                                                   |
| Upload checks               | `file-type`: the real file type, not the extension                                                                                                                                                                                         |
| Upload drop area            | `react-dropzone`                                                                                                                                                                                                                           |
| Campaign table              | `@tanstack/react-table`                                                                                                                                                                                                                    |

Add each library in the PR that first uses it. Check its licence first: no AGPL or non-commercial code or models inside the app.

We write these ourselves: the agent loop, approvals, the brand check rules, quotas, Layouts, the `DesignDoc` format, and the calendar (a month grid of reminders, and the first thing to be simplified if time runs short).

### 7.3 Authentication [DECIDED, grill 2026-12-16]

- **Email + password** (already working) is the primary method, and it backs the judges' demo account.
- **Google OAuth** is added if time allows.
- **No magic link** in the MVP, because it needs an email provider and adds a failure point while judges try the app.
- The sign-in screen in code follows this choice, not Figma.

## 8. Architecture [PROPOSED unless marked]

### 8.1 Folder layout

Items marked ✚ do not exist yet. Repo convention holds: **apps own env and wiring; packages export factories**.

```
apps/
  web/                    Next.js: pages, client components, wiring
    src/app/
      (auth)/             /sign-in, /sign-up
      (app)/home/         placeholder for now
      (app)/campaigns/    ✚ list + [id] workspace
      (app)/brand-kit/    ✚ onboarding + gate 1
      (app)/calendar/     ✚
      (app)/media/        ✚
      (app)/settings/     ✚ incl. language preferences
    src/services.ts       wiring: db, auth, queue, storage
  worker/                 consumes the job queue, runs the agent loop
packages/
  api/                    oRPC routers: brand, brandKit, product, campaign, asset,
                          approval, agentRun, export, schedule, media ✚
  db/                     Drizzle schema + migrations (domain tables ✚)
  auth/                   Better Auth
  ui/                     shadcn/Base UI + globals.css (Figma tokens)
  agent/                  createAgent(deps): tool-use loop, run state machine;
                          Zod tool definitions, prompts, QC retry policy ✚
  design-doc/             Zod "DesignDoc" (layered document), per-format Layouts,
                          drawing for the browser and the PNG
  storage/                createStorage(config): S3-compatible client, presigned URLs
  imaging/                sharp: checks uploads, SVG to PNG; logo variants, palette ✚
  fonts/                  the font catalogue (30 fonts), for the browser and the renderer
  jobs/                   createJobQueue(env), startWorker(env, handlers) (pg-boss)
docker-compose.yml        web, worker, postgres, rustfs
```

Dependencies stay one-way:

- `apps/web → api → {db, auth, jobs, storage, imaging}`
- `apps/worker → {agent, jobs, db, storage}`
- `agent → {db, design-doc, storage}`
- `db → {design-doc, fonts}`; `design-doc` depends on `fonts` only, and `fonts` on nothing internal.

Record any graph change in `docs/architecture.md` and an ADR.

### 8.2 Data model

The tables, relations and columns are in `docs/data-model.md` [DECIDED, domain 2026-12-21]. The rules below are the product decisions behind them.

Decided constraints [DECIDED, grill 2026-12-16]:

- **Gates are `approval.kind`** (`brand_kit` / `plan` / `asset`). The handover's numeric `gate` and `subjectType` columns were redundant and merged into `kind`. "Gate 1/2/3" stays fine as team shorthand in docs and pitch.
- **One brand per account** in the MVP; onboarding creates it, and there is no brand picker. `brand` stays a table so multi-brand is possible later. **Organisation = brand**: the Better Auth organization plugin is not installed.
- **The brand kit is versioned** (ADR 0005). Each approved change creates a new version. A campaign pins the `brandKitId` active when it started, so editing the brand kit never silently changes a running campaign, and QC always checks against the palette the asset was made with. A user's own edit on the Brand Kit page becomes the new active version without an approval.
- User preferences (display language, default content language) are Better Auth `additionalFields` on the user [DECIDED, domain 2026-12-21].

Decided constraints [DECIDED, domain 2026-12-21]:

- **One plan item = one asset.** There is no separate plan-item table: an asset in `planned` status is the plan item. Its `publishAt` becomes a `schedule` row once the asset is approved; an asset without one (e.g. a marketplace listing image) is exported but never scheduled.
- **Formats**: the agent plans only with presets. A user may add a custom format of 256 to 4096 px per side, which carries no channel. Custom formats get the same QC and export as presets.
- **Prices are text, not fields.** An asset's copy has no price slot; a price appears only inside the headline, subline or CTA. When the text names a price for a product whose price is known, QC checks it against that price after the goal's discount; otherwise the price check is skipped.
- **A failing Brand check blocks approval.** After 2 auto-fixes the asset stays `qc_failed`; the user edits it (QC re-runs), requests a revision, or discards it.
- **Editing an approved asset voids its approval**, re-runs QC, and needs a new approval before export.
- **Every auto-fix and revision creates an `asset_version`**, and so does editing an approved asset. Only the latest version can be approved or exported; older ones stay viewable (Media's "Did not pass" filter).
- **QC rules are fixed for every brand** in the MVP and shown read-only on the Brand Kit page: contrast ≥ 4.5:1, minimum text size, on-palette colours, logo visible, spelling and price, no stray text in the background.

### 8.3 Agent loop that stops at gates (the technical core)

1. The UI calls an oRPC procedure (e.g. `campaign.start`). It creates an `agent_run` (`queued`), **enqueues a job**, and returns the `runId` immediately.
2. The worker picks up the job, loads `messages` from the DB, calls the model with the tool list, and executes tool calls. It **records every step in `agent_step`** and saves `messages` after each turn.
3. When the model calls `request_approval`:
   - the worker creates a pending `approval` and sets the run to `waiting_approval`;
   - it saves `messages` **without** the tool result for that call;
   - the **job ends**; nothing waits in memory.
4. The user decides in the UI. `approval.decide` saves the decision and **enqueues a resume job**. The worker appends a tool result carrying the decision (plus revision note or plan edits) and continues the loop. Runs survive refreshes and restarts.
5. Heavy steps (generate + render + QC) run in parallel per asset, with at most 2 QC retries and a background cache keyed by prompt hash.
6. The UI reads progress by **polling `agent_step` every 1 to 2 seconds** while a run is active [DECIDED, grill 2026-12-16]. Streaming is considered only if time remains after the feature freeze.
7. Permanent actions (export, scheduling) run **only** for assets whose approval is `approved`, enforced in tool code.
8. A provider quota or credit error moves the run to a resumable state, not `failed` (5.6).

### 8.4 Server PNG renderer [DECIDED, ADR 0011]

- One layered document format is used by both the editor (react-konva) and the server PNG render, so what users edit is what they export.
- Define our own Zod `DesignDoc` schema in `packages/design-doc` rather than storing raw Konva JSON, so the renderer can change without a data migration.
- [DECIDED 2026-12-24] A design stores colours as palette roles, and its text sizes and line breaks (ADR 0014). A text that is too long gets smaller, down to 28 px at the least; if it still does not fit, the **Brand check** fails it and nothing is cut off.
- [DECIDED 2026-12-24] Two **Layouts** per preset to begin with, one with a product photo and one without: 8 in total. Custom sizes wait until the four presets are stable.
- The worker renders with `konva` on `skia-canvas`. Deployment is a Docker container on a VPS (section 9), so native libraries are available.

## 9. Infrastructure [DECIDED, grill 2026-12-16]

The official competition deployment runs on the **owner's VPS** (Docker Compose behind the Caddy already on the host). Cloudflare is on the roadmap, not the competition deploy.

- **Prod is isolated from dev** (the host is also a dev machine):
  - its own checkout, compose project, `.env` and volumes;
  - prod web binds to `127.0.0.1:3100`;
  - prod Postgres is not published to the host at all; RustFS binds its S3 port to `127.0.0.1` for Caddy, and its console is not published.

  `bun run dev` or `db:down` can therefore never touch the judges' demo data.

- **HTTPS**: Caddy `reverse_proxy` from an app subdomain to `127.0.0.1:3100`. The RustFS S3 API gets a second subdomain, so browsers use presigned GET/PUT directly while buckets stay private. The domain is **[OPEN]**.
- **Staging** [DONE 2026-12-23]: `visora-staging.rugefx.dev`, behind a shared password, for previews within the team (`docs/deploy.md`).
- **Deploy**: every merge to `main` that passes `check` triggers a GitHub Actions `deploy` job. It SSHes into the VPS with a dedicated deploy key and runs `git pull`, then `docker compose up -d --build`, then the migration as a one-shot service. The deployed version therefore always matches `main`, and the video.
- **Database**: Postgres 18 in compose, with a daily `pg_dump` via cron, keeping the last 7.
- **Secrets**: prod API keys live only in the prod `.env` on the VPS and are never shared with members' dev keys.

## 10. Status and plan

### 10.1 Repo

Scaffold, engineering docs, agent skills, CI, `main` protection and the initial auth migration are in place. The product domain is **not implemented**:

- the router has only `healthCheck` and `privateData`;
- the schema holds only the auth tables;
- the design system, sign-in, sign-up and an empty `/home` are the only pages.

See `docs/known-gaps.md`.

### 10.2 Timeline

The team backlog (Google Sheets) groups work by week; `docs/workflow.md` explains how a backlog row becomes GitHub Issues.

| Week                 | Focus                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| W1 (to 20 Dec)       | Repo, DB schema, deployment, storage, demo-account auth, UI design                                                                                                                         |
| W2 (21 to 27 Dec)    | Agent orchestrator, tools + Zod, planner, gate 2, live agent panel, product catalogue, `generate_background`, multi-size templates, `render_template`, background cache, sample brand data |
| W3 (28 Dec to 1 Jan) | Brand QC + auto-fix, review gallery + scores, canvas editor, gate 3, regenerate from note, export, calendar; **feature freeze 1 Jan**                                                      |
| W4 (2 to 6 Jan)      | End-to-end under 5 minutes for 4 assets, smoke tests with odd input, bug fixes, demo account, README, version pinning, video, submission                                                   |

### 10.3 Suggested implementation order (fastest path to a stable demo)

1. Domain schema + migrations; seed the "Kopi Senja" demo brand.
2. `packages/storage` + RustFS; upload of logos, past posts and product photos into Media.
3. `packages/agent` + `apps/worker` + pg-boss: a brand-kit run through **gate 1** (thin end to end first).
4. Planner + **gate 2**; the agent panel reads `agent_step`.
5. `design-doc` + Layouts for the 4 required preset formats + `generate_background` (`stub`, then `cloudflare`, with cache) + `render_template`.
6. `run_brand_qc` (deterministic contrast first, then Haiku vision) + automatic retry.
7. Review + **gate 3** + per-asset revision; stage 1 of the canvas editor (6.3).
8. `export_assets` + `schedule_post` + calendar.
9. Prod deploy pipeline (section 9). Then UI polish to match Figma, i18n, empty and error states, and the nine-section README.

## 11. Demo scenario [DECIDED as the reference]

**Fictional brand:** **Kopi Senja**, an iced-milk-coffee shop in Bogor selling on Shopee Food and Instagram.

- Brand kit: dark brown and cream with a sunset-orange accent, bold serif headings, casual tone ("pakai 'kamu'").
- Inputs: a PNG logo, 3 past Instagram posts, and 3 phone product photos (iced milk coffee, palm-sugar coffee, croissant) named and priced as products.
- Judges' demo account: `demo@kopisenja.test`, holding a pre-filled campaign.

**Preliminary video script** (target 2:45, one take, 90 s to 3 min):

1. 0:00 Dashboard + brand kit → "New campaign".
2. 0:15 Goal: "Promo 12.12, diskon 20% semua kopi susu, mulai Jumat" → Run.
3. 0:30 Agent panel: `get_brand_kit`, `get_products`, `plan_campaign` → a plan of 4 items with publish times (feed 1080x1350, story 1080x1920, Shopee banner 1200x628 with no publish time, TikTok thumbnail 1080x1920).
4. 0:55 **Gate 2**: change the story copy to "Diskon 20%, cuma 3 hari" → approve the plan.
5. 1:15 Parallel generation and render. One banner fails QC ("contrast 2.8:1, minimum 4.5:1"); the agent darkens the background; it turns green.
6. 1:45 **Gate 3**: reject the IG feed asset ("background too busy, focus on the glass"). The agent regenerates only that asset; approve all.
7. 2:15 Download the ZIP of 4 approved PNGs; the calendar already shows Friday to Sunday from the plan's publish times.
8. 2:35 Summary: "4 assets, 3 approvals, about 3 minutes" + URL.

**Final live demo**: the same flow with a goal from the judges. Keep a campaign paused at gate 3 and a backup video.

**Mitigations**:

- parallel generation;
- background cache;
- input validation and the usage limits (5.6);
- the quota-exhausted state;
- a "no text, no letters" negative prompt, plus vision QC that rejects backgrounds containing text.

**Measurable targets (proposal)**:

- goal → 4 export-ready assets in **under 5 minutes**;
- **≥ 80%** of assets pass QC (first time or after auto-fix);
- **0** assets with broken text;
- contrast **≥ 4.5:1**;
- test-user satisfaction **≥ 4/5**.

## 12. Still open

| Item                    | Note                                                                                                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prod domain             | Pick it, then set up the Caddy subdomains (section 9)                                                                                                                                                                                                                             |
| Re-read limit           | Is 3 "Baca ulang" per day right? Decide from measured cost per read, and whether it should count towards the quota                                                                                                                                                                |
| Cut-out quality         | Two drinks in clear glasses came out clean, two bags of food held in a hand did not (2026-12-24). Food on plates and in bowls did, also from above (2026-12-26). The **Photo check** rejects the rest. Still to test: a labelled package, more snacks in clear plastic (ADR 0012) |
| Problem validation data | Interview 5 to 10 online sellers (optional, strengthens the 20% problem criterion)                                                                                                                                                                                                |

## 13. Links

| What               | Where                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Repo               | https://github.com/TOKEN-PAPA-HABIS/visora                                                                             |
| Figma design       | https://www.figma.com/design/rr5aN1acKgBhSBmRuJvJ8a/Token-Papa-Habis                                                   |
| Figma prototype    | https://www.figma.com/proto/rr5aN1acKgBhSBmRuJvJ8a/Token-Papa-Habis?node-id=124-6312&starting-point-node-id=124%3A6312 |
| Product references | Stocktree (https://stocktree.io/) for the SaaS look; the Figma editor UI for the workspace; Linear/Vercel for density  |

The backlog sheet, proposal, guidebook and design screenshots are team-internal and shared outside the repo.
