# UI

shadcn/ui with the style **`base-lyra`**, built on **Base UI** (`@base-ui/react`), plus Tailwind CSS 4, Lucide icons, `next-themes` and `sonner`.

## Base UI, not Radix

Base UI components look like familiar shadcn components but have a different API. Most training data assumes Radix.

- To compose a component as another element, pass it as `render`: `<DropdownMenuTrigger render={<Button variant="outline" />}>`. Base UI has no `asChild`.
- Component props come from Base UI, e.g. `ButtonPrimitive.Props`. Read the component source in `packages/ui/src/components/` before you use a component in a new way.

## Where components go

| Kind                                        | Location                      | Add with                                                      |
| ------------------------------------------- | ----------------------------- | ------------------------------------------------------------- |
| Shared primitive (button, dialog, table, …) | `packages/ui/src/components/` | `bun x shadcn@latest add <name> -c packages/ui` (from root)   |
| App-specific component or block             | `apps/web/src/components/`    | `bun x shadcn@latest add <block>` from `apps/web`, or by hand |

Import shared components as `@sloptify-tbd/ui/components/<name>`, and the `cn` helper from `@sloptify-tbd/ui/lib/utils`. The `shadcn` skill covers CLI usage, registries and composition.

Already installed in `packages/ui`: `attachment`, `bubble`, `button`, `card`, `checkbox`, `dropdown-menu`, `empty`, `input`, `input-group`, `label`, `marker`, `message`, `message-scroller`, `skeleton`, `sonner`, `textarea` and `tooltip`. Check the folder for the current set before you add one.

## Styling and theming

- Design tokens (CSS variables, light and `.dark`) live in `packages/ui/src/styles/globals.css`. Change tokens there, never per component.
- `apps/web/src/index.css` imports `@sloptify-tbd/ui/globals.css`, so app-level CSS stays minimal.
- Tailwind scans `apps/**` and `packages/ui/**` through the `@source` lines in `globals.css`. If you add a new app or package that has classes, add a matching `@source` line.
- Use theme-aware token classes (`bg-background`, `text-muted-foreground`, …) instead of raw colors, so dark mode keeps working. The theme provider is `next-themes` with `attribute="class"`.
- For toasts, call `toast` from `sonner`. The `<Toaster>` is mounted in `components/providers.tsx`.
