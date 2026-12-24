import { formats, layouts } from "@visora/design-doc";
import { ArrowUpRightIcon } from "lucide-react";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";

import { Logo } from "@/components/logo";
import { ModeToggle } from "@/components/mode-toggle";
import { ENV } from "@/env.server";

import { catalog, type CatalogEntry } from "./catalog";
import { CodeBlock } from "./code-block";
import { foundations } from "./foundations";
import { LayoutPreview } from "./layout-preview";
import { readExample } from "./source";

export const metadata = { title: "Design system" };

const FIGMA_FILE = "https://www.figma.com/design/rr5aN1acKgBhSBmRuJvJ8a/Token-Papa-Habis";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-10 border-t pt-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Entry({
  id,
  title,
  use,
  aside,
  children,
}: {
  id: string;
  title: string;
  use: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article id={id} className="flex min-w-0 scroll-mt-6 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h3 className="text-base font-semibold">{title}</h3>
          {aside}
        </div>
        <p className="max-w-prose text-muted-foreground">{use}</p>
      </div>
      {children}
    </article>
  );
}

async function ComponentEntry({ name, title, use, figma, from }: CatalogEntry) {
  const [{ default: Example }, code] = await Promise.all([
    import(`./examples/${name}`) as Promise<{ default: ComponentType }>,
    readExample(name),
  ]);

  return (
    <Entry
      id={name}
      title={title}
      use={use}
      aside={
        <>
          <code className="font-mono text-2xs text-muted-foreground">
            {from ?? `@visora/ui/components/${name}`}
          </code>
          {figma && (
            <a
              href={`${FIGMA_FILE}?node-id=${figma.node.replace(":", "-")}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-link hover:underline"
            >
              Figma: {figma.name}
              <ArrowUpRightIcon className="size-3" />
            </a>
          )}
        </>
      }
    >
      <div className="rounded-lg border p-4">
        <Example />
      </div>
      <CodeBlock code={code} label={title} />
    </Entry>
  );
}

function NavGroup({ title, items }: { title: string; items: { id: string; title: string }[] }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="px-2 py-1 font-semibold">{title}</span>
      {items.map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          className="rounded-md px-2 py-1 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {item.title}
        </a>
      ))}
    </div>
  );
}

/** The design system on one page, for development and staging. Its text is English and not translated. */
export default function DesignPage() {
  if (ENV.NODE_ENV === "production" && !ENV.DESIGN_GALLERY) {
    notFound();
  }

  return (
    <div lang="en" className="mx-auto flex max-w-6xl flex-col gap-x-10 px-6 lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-4 py-6 lg:sticky lg:top-0 lg:h-dvh lg:w-48 lg:overflow-y-auto">
        <div className="flex items-center justify-between">
          <Logo />
          <ModeToggle />
        </div>
        <nav aria-label="Design system" className="hidden flex-col gap-4 lg:flex">
          <NavGroup title="Foundations" items={foundations} />
          {catalog.map((group) => (
            <NavGroup
              key={group.title}
              title={group.title}
              items={group.entries.map(({ name, title }) => ({ id: name, title }))}
            />
          ))}
          <NavGroup title="Layouts" items={layouts.map(({ key }) => ({ id: key, title: key }))} />
        </nav>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col gap-12 pb-16 lg:pt-6">
        <h1 className="text-xl font-semibold">Design system</h1>
        <Section title="Foundations">
          {foundations.map(({ id, title, use, Content }) => (
            <Entry key={id} id={id} title={title} use={use}>
              <Content />
            </Entry>
          ))}
        </Section>
        {catalog.map((group) => (
          <Section key={group.title} title={group.title}>
            {group.entries.map((entry) => (
              <ComponentEntry key={entry.name} {...entry} />
            ))}
          </Section>
        ))}
        <Section title="Layouts">
          {layouts.map(({ key, format, description }) => (
            <Entry
              key={key}
              id={key}
              title={key}
              use={description}
              aside={
                <code className="font-mono text-2xs text-muted-foreground">
                  {format}, {formats[format].width}×{formats[format].height}
                </code>
              }
            >
              <LayoutPreview layoutKey={key} />
            </Entry>
          ))}
        </Section>
      </main>
    </div>
  );
}
