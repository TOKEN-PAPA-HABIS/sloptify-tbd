import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// The Docker image resolves the env at boot through varlock/auto-load
const withVarlock = varlockNextConfigPlugin({ freezeIntoBundle: false });
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  typedRoutes: true,
  reactCompiler: true,
  output: "standalone",
  // The gallery reads these files at runtime to show their source
  outputFileTracingIncludes: {
    "/design": ["./src/app/design/examples/*.tsx", "../../packages/ui/src/styles/globals.css"],
  },
};

export default withVarlock(withNextIntl(nextConfig));
