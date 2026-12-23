// Fails when a shared component is missing from the /design gallery, or the gallery lists one
// that no longer exists. Run by `bun run check` and CI.
import { readdirSync } from "node:fs";
import { basename, join } from "node:path";

import { catalog } from "../src/app/design/catalog";

const app = join(import.meta.dirname, "..");
const names = (dir: string) =>
  readdirSync(join(app, dir))
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => basename(file, ".tsx"));

const components = names("../../packages/ui/src/components");
const examples = names("src/app/design/examples");
const entries = catalog.flatMap((group) => group.entries);
const listed = entries.map((entry) => entry.name);

const problems = [
  ...components
    .filter((name) => !listed.includes(name))
    .map((name) => `packages/ui component "${name}" has no entry in catalog.ts`),
  ...entries
    .filter((entry) => !entry.from && !components.includes(entry.name))
    .map((entry) => `catalog.ts lists "${entry.name}", which is not in packages/ui`),
  ...listed
    .filter((name) => !examples.includes(name))
    .map((name) => `catalog.ts lists "${name}", but examples/${name}.tsx is missing`),
  ...examples
    .filter((name) => !listed.includes(name))
    .map((name) => `examples/${name}.tsx has no entry in catalog.ts`),
];

if (problems.length > 0) {
  console.error(`The /design gallery (apps/web/src/app/design) is out of date:`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
