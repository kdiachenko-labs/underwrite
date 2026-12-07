import path from "path";
import { config as loadDotenv } from "dotenv";
import type { NextConfig } from "next";

// Support local config.env during local development alongside .env.local; on Vercel env vars come from Project Settings.
loadDotenv({ path: path.join(process.cwd(), "config.env"), quiet: true });

const nextConfig: NextConfig = {
  // Lets a production build run next to `npm run dev` (NEXT_DIST_DIR=.next-build npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Never bundle local secrets into a build.
  outputFileTracingExcludes: { "*": ["config.env", ".env.local", "data/**"] },
  async redirects() {
    return [
      { source: "/analyze", destination: "/check", permanent: false },
      { source: "/feed", destination: "/scout", permanent: false },
    ];
  },
};

export default nextConfig;
