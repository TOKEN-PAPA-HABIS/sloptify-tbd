import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type Token = { name: string; figma?: string };

/** The example's own source, so the code on the page is the code that runs. */
export function readExample(name: string) {
  return readFile(join(process.cwd(), "src/app/design/examples", `${name}.tsx`), "utf8");
}

/** The colour tokens in globals.css, grouped under the comment that precedes them. */
export async function readColours() {
  const css = await readFile(
    join(process.cwd(), "../../packages/ui/src/styles/globals.css"),
    "utf8",
  );
  const light = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
  const groups: { title: string; tokens: Token[] }[] = [];

  for (const line of light.split("\n")) {
    const heading = line.match(/^ {2}\/\* (.+) \*\/$/);
    const token = line.match(/^ {2}--([\w-]+): (?:#|rgb).+?;(?: \/\* (.+) \*\/)?$/);

    if (heading) {
      groups.push({ title: heading[1]!, tokens: [] });
    } else if (token && !token[1]!.startsWith("shadow")) {
      groups
        .at(-1)
        ?.tokens.push({ name: token[1]!, figma: token[2]?.includes("/") ? token[2] : undefined });
    }
  }

  return groups.filter((group) => group.tokens.length > 0);
}
