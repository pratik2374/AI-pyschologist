import path from "node:path";
import type { NextConfig } from "next";

// This app lives inside the backend repo, which has its own package-lock.json one level
// up. Without an explicit root, Next infers the repo root as the workspace: Turbopack
// then resolves modules (e.g. `tailwindcss`) from the wrong node_modules and watches
// the entire repo. Pin both roots to this folder.
const root = path.join(__dirname);

const nextConfig: NextConfig = {
  turbopack: { root },
  outputFileTracingRoot: root,
};

export default nextConfig;
