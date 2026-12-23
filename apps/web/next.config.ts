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
};

export default withVarlock(withNextIntl(nextConfig));
