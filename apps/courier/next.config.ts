import type { NextConfig } from "next";

/**
 * Default build = static single-page demo (no server): `out/` can be hosted anywhere as plain files.
 * Asset paths are relative so the page works under any URL prefix.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "export",
  assetPrefix: ".",
  images: { unoptimized: true },
};

export default nextConfig;
