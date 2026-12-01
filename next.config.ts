import type { NextConfig } from "next";

// NEXT_PUBLIC_DEMO=1 builds a static site for GitHub Pages: no server, fake
// verdicts. Limiting pageExtensions to .tsx leaves out the .ts API route,
// which a static export can't include.
const demo = process.env.NEXT_PUBLIC_DEMO === "1";
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = demo
  ? { output: "export", pageExtensions: ["tsx"], basePath, trailingSlash: true }
  : {};

export default nextConfig;
