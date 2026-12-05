import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(process.cwd(), "src"), "server-only": path.resolve(process.cwd(), "src/test/server-only-stub.ts") } },
  test: { environment: "node", include: ["src/**/*.test.ts", "research/**/*.test.ts", "mcp/**/*.test.ts"] },
});
