import path from "path";
import { config as loadDotenv } from "dotenv";
import type { NextConfig } from "next";

// Load config.env at startup so middleware (e.g. UNDERWRITE_PASSWORD) sees settings
// documented in config.env.example without baking secrets into the client bundle.
loadDotenv({ path: path.join(process.cwd(), "config.env"), quiet: true });

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  // Lets a production build run next to `npm run dev` (NEXT_DIST_DIR=.next-build npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Docker / hosted builds set NEXT_OUTPUT=standalone (see Dockerfile).
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  // Never bundle secrets or the local database into a build.
  outputFileTracingExcludes: { "*": ["config.env", "data/**"] },
  // Older addresses from before the app became single-user.
  async redirects() {
    return [
      { source: "/analyze", destination: "/check", permanent: false },
      { source: "/feed", destination: "/scout", permanent: false },
    ];
  },
};

export default nextConfig;
