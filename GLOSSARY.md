# Glossary

The domain vocabulary for Visora, an AI agent that turns a seller's campaign goal into brand-consistent visual assets, with a human approving each step. When code, issues or docs name a domain concept, they use the term exactly as defined here. UI copy (ID/EN) may use different words; the mapping lives in the i18n messages, not here.

## Language

### Brand

**Brand**:
The business whose content the app produces. An account owns exactly one **Brand** in the MVP.
_Avoid_: Organization, workspace, store, shop

**Brand kit**:
The approved visual and verbal identity of a **Brand**, as a numbered version: colour palette with a role per colour, heading and body fonts, logo variants, and tone of voice. Every change creates a new version, and the latest approved version is the active one.
_Avoid_: Style guide, brand profile, theme

**Past post**:
An image the **Brand** published before using the app, uploaded during onboarding so the agent can read the **Brand**'s existing look and tone when proposing its first **Brand kit**.
_Avoid_: Reference image, inspiration, old content

**Product**:
Something the **Brand** sells, recorded as a product photo in **Media** with a name and an optional price.
_Avoid_: Catalogue item, SKU, menu item

**Photo check**:
The automatic inspection of a product photo right after its upload. A photo that would spoil an **Asset** is rejected with the reasons, and the **Product** has no usable photo until it gets another one.
_Avoid_: Photo QC, validation, moderation

**Media**:
The **Brand**'s file library: uploads (logos, product photos, place photos, **Past posts**) and the images of its **Assets**.
_Avoid_: Assets (for uploads), gallery, files

### Campaign

**Campaign**:
One promotional effort for a **Brand**, started from a **Goal** and producing a set of **Assets**. It has a name and can have a run period, and is pinned to the **Brand kit** version that was active when it started.
_Avoid_: Project, job, order

**Goal**:
The user's free-text description of what a **Campaign** should achieve, e.g. "12.12 promo, 20% off all iced coffee, starting Friday".
_Avoid_: Prompt, brief, request

**Plan**:
The agent's proposal for a **Campaign**, awaiting **Approval**: a summary (audience, key message, call to action, tone, and a period when the **Goal** gives one) and a list of **Plan items**. A rejected **Plan** is re-proposed from the user's note.
_Avoid_: Brief, strategy, outline

**Plan item**:
One entry of a **Plan** that becomes exactly one **Asset**: a title, a **Format**, the main text, and an optional publish time.
_Avoid_: Post, slot, deliverable

**Asset**:
One designed image in exactly one **Format**, belonging to a **Campaign**, together with its **Caption**. The same design in two sizes is two **Assets**.
_Avoid_: Artboard (the canvas's view of an **Asset**), creative, design, output, post

**Asset version**:
One state of an **Asset**'s design. Every **Auto-fix** and **Revision** creates a new version, and so does editing an approved version, so an approved version never changes. Only the latest can be approved or exported, and older ones stay viewable.
_Avoid_: Draft, history entry

**Caption**:
The text published alongside an **Asset** on social media, written by the agent in the **Campaign**'s content language. It is not part of the image.
_Avoid_: Copy (which means the text inside the image), description

**Format**:
The size of an **Asset**: either a preset (a named size for a channel, such as an Instagram story at 1080×1920) or a custom width and height set by the user. Only users create custom **Formats**; the agent plans with presets.
_Avoid_: Size, aspect ratio, template

**Layout**:
The arrangement of an **Asset**'s background, product photo, text and logo within its **Format**, chosen from a fixed set the app provides. The agent picks one and the user may switch it; nobody creates new ones.
_Avoid_: Template, composition

**Discarded asset**:
An **Asset** the user removed from its **Campaign**. It no longer counts toward the **Campaign**'s progress or limits.
_Avoid_: Deleted asset, archived asset

### Human gates

**Approval**:
A human decision the agent must wait for, on one of three subjects: a proposed **Brand kit**, a **Campaign**'s **Plan**, or an **Asset**. Each **Asset** is approved on its own, and editing an approved **Asset** voids its **Approval**.
_Avoid_: Gate (team shorthand only), review, sign-off

**Brand check**:
The automatic inspection of an **Asset** against its **Brand kit** and readability rules before a human sees it. An **Asset** that fails it cannot be approved until it passes.
_Avoid_: QC (internal shorthand only), QA, validation, lint

**Auto-fix**:
The agent's own correction of an **Asset** that failed the **Brand check**, made before any human sees it.
_Avoid_: Revision, retry

**Revision**:
Regenerating a single **Asset** because a human rejected it with a note.
_Avoid_: Auto-fix, redo, retry

### Agent

**Agent run**:
One execution of the agent toward an outcome: proposing a **Brand kit**, producing a **Campaign**'s **Plan** and **Assets**, or making one **Revision**.
_Avoid_: Job, task, session, conversation

**Agent step**:
One action inside an **Agent run**, such as a tool call, shown to the user as the agent's activity log.
_Avoid_: Event, message, log line

**Paused run**:
An **Agent run** stopped because an AI provider's quota or credit ran out. It resumes without losing progress.
_Avoid_: Failed run, stuck run

### Calendar and limits

**Scheduled post**:
An approved **Asset** placed at its publish time in the content calendar as a reminder, created from its **Plan item**. The user marks it posted; the app never publishes it.
_Avoid_: Publication, auto-post

**Quota**:
How many **Campaigns** and **Assets** an account may create per calendar month. Exports are unlimited.
_Avoid_: Plan (that word means a **Campaign**'s **Plan**), credits, package

## Flagged ambiguities

- "Template" was used both for the fixed arrangement of elements and for a user-facing template system. There is no user-facing template system: the concept is **Layout**.
- The UI's "Paket" (a pricing tier) collides with a **Campaign**'s **Plan** when translated as "plan". Code uses **Quota** for limits and never names a pricing tier "plan".
- "Copy" means text inside the image (headline, subline, call to action); **Caption** means text posted beside it.
