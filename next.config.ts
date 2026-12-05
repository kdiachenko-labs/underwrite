import type { NextConfig } from "next";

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
