import path from "node:path";
import type { NextConfig } from "next";

// This app lives inside the backend repo, which has its own package-lock.json one level
// up. Without an explicit root, Next infers the repo root as the workspace: Turbopack
// then resolves modules (e.g. `tailwindcss`) from the wrong node_modules and watches
// the entire repo. Pin both roots to this folder for local runs.
//
// Vercel sets VERCEL=1 during its builds. Its builder expects the default roots and
// fails with "ENOENT .next/routes-manifest-deterministic.json" when they are pinned,
// so leave them alone there.
const root = path.join(__dirname);
const onVercel = Boolean(process.env.VERCEL);

const nextConfig: NextConfig = onVercel
  ? {}
  : {
      turbopack: { root },
      outputFileTracingRoot: root,
    };

export default nextConfig;
