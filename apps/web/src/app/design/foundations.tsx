import { fonts, fontStyles } from "@visora/fonts";
import "@visora/fonts/fonts.css";
import { FolderIcon, HouseIcon, ImageIcon, PaletteIcon, SettingsIcon } from "lucide-react";

import { AgentIcon } from "@/components/agent-icon";
import { Logo } from "@/components/logo";

import { readColours } from "./source";

const type = [
  ["text-2xl font-semibold", "32/40", "Display on public pages"],
  ["text-xl font-semibold", "24/32", "Title of a large empty screen"],
  ["text-lg font-semibold", "20/28", "Page title"],
  ["text-base font-semibold", "15/24", "Section title"],
  ["text-sm font-semibold", "13/22", "Card and dialog title"],
  ["text-sm", "13/22", "Opening paragraph"],
  ["text-xs font-semibold", "11/16", "Panel section title"],
  ["text-xs", "11/16", "Body text, the default"],
  ["text-xs font-medium", "11/16", "Labels, tabs and buttons"],
  ["text-2xs", "10/14", "Supporting text and badges"],
  ["text-3xs", "9/12", "Captions and field hints"],
  ["font-mono text-xs", "11/16", "Agent log"],
];

const radii = [
  ["rounded-sm", "4 px", "Badges, menu items"],
  ["rounded-md", "5 px", "Buttons, fields"],
  ["rounded-lg", "8 px", "Cards, menus"],
  ["rounded-xl", "13 px", "Dialogs"],
];

const shadows = [
  ["shadow-sm", "Smallest"],
  ["shadow-md", "Medium"],
  ["shadow-lg", "Menus, dialogs, toasts"],
];

function Caption({ name, note }: { name: string; note?: string }) {
  return (
    <div className="flex flex-col">
      <code className="font-mono text-2xs">{name}</code>
      {note && <span className="text-2xs text-muted-foreground">{note}</span>}
    </div>
  );
}

async function Colours() {
  const groups = await readColours();

  return groups.map((group) => (
    <div key={group.title} className="flex flex-col gap-2">
      <h4 className="text-muted-foreground">{group.title}</h4>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {group.tokens.map((token) => (
          <div key={token.name} className="flex flex-col gap-1">
            <div
              className="h-10 rounded-lg border"
              style={{ backgroundColor: `var(--${token.name})` }}
            />
            <Caption name={token.name} note={token.figma} />
          </div>
        ))}
      </div>
    </div>
  ));
}

function Gradients() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-1">
        <div className="h-16 rounded-lg bg-agent-gradient" />
        <Caption name="bg-agent-gradient" note="Only on what the agent is or does" />
      </div>
      <div className="flex flex-col gap-1">
        <div className="h-16 rounded-lg bg-brand-gradient" />
        <Caption name="bg-brand-gradient" note="Only on the brand panel of the public pages" />
      </div>
    </div>
  );
}

function Type() {
  return type.map(([className, size, use]) => (
    <div key={className} className="flex flex-col gap-x-4 sm:flex-row sm:items-baseline">
      <code className="w-48 shrink-0 font-mono text-2xs text-muted-foreground">
        {className} · {size}
      </code>
      <span className={className}>{use}</span>
    </div>
  ));
}

function Radius() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {radii.map(([className, size, use]) => (
        <div key={className} className="flex flex-col gap-1">
          <div className={`h-16 border border-border-strong bg-card ${className}`} />
          <Caption name={`${className} · ${size}`} note={use} />
        </div>
      ))}
    </div>
  );
}

function Shadow() {
  return (
    <div className="grid gap-6 sm:grid-cols-3">
      {shadows.map(([className, use]) => (
        <div key={className} className="flex flex-col gap-2">
          <div className={`h-16 rounded-lg bg-popover ${className}`} />
          <Caption name={className!} note={use} />
        </div>
      ))}
    </div>
  );
}

function Icons() {
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <HouseIcon className="size-3.5" />
        <FolderIcon className="size-3.5" />
        <PaletteIcon className="size-3.5" />
        <ImageIcon className="size-3.5" />
        <SettingsIcon className="size-3.5" />
        <Caption name="lucide-react, size-3.5" note="14 px; the 1.25 px line is set globally" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <AgentIcon />
        <Caption name="<AgentIcon />" note="The agent, never decoration" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Logo />
        <Caption name="<Logo />" note='variant="mono" on the brand panel' />
      </div>
    </>
  );
}

function BrandFonts() {
  return fontStyles.map((style) => (
    <div key={style} className="flex flex-col gap-2">
      <h4 className="text-muted-foreground capitalize">{style}</h4>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {fonts
          .filter((font) => font.style === style)
          .map((font) => (
            <div key={font.id} className="flex min-w-0 flex-col gap-1">
              <div lang="id" style={{ fontFamily: `"${font.name}"` }}>
                <p className="text-xl" style={{ fontWeight: font.weights.at(-1) }}>
                  Diskon 20% Rp15.000
                </p>
                <p className="text-sm">Kopi susu gula aren, cuma 3 hari!</p>
              </div>
              <Caption
                name={font.id}
                note={`${font.name} · ${font.weights.join(", ")} · ${font.suits.join(", ")}`}
              />
            </div>
          ))}
      </div>
    </div>
  ));
}

export const foundations = [
  {
    id: "colours",
    title: "Colours",
    use: "The token name, with its Figma variable below. Use it as bg-, text- or border-.",
    Content: Colours,
  },
  {
    id: "gradients",
    title: "Gradients",
    use: "Two gradients, each with one job.",
    Content: Gradients,
  },
  {
    id: "type",
    title: "Type",
    use: "Geist, with Geist Mono for logs and codes. Size and line height in px.",
    Content: Type,
  },
  {
    id: "radius",
    title: "Radius",
    use: "Figma calls 5, 8 and 13 sm, md and lg, so match by number.",
    Content: Radius,
  },
  {
    id: "shadow",
    title: "Shadow",
    use: "Only on elements that float. Cards use a border.",
    Content: Shadow,
  },
  { id: "icons", title: "Icons and logo", use: "Lucide icons at 14 px.", Content: Icons },
  {
    id: "brand-fonts",
    title: "Brand fonts",
    use: "The catalogue a seller's brand kit chooses from. Only for the seller's designs and previews, never for our own interface.",
    Content: BrandFonts,
  },
];
