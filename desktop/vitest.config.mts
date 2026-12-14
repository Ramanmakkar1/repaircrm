import { defineConfig } from "vitest/config";

// Unit tests of the PC app's pure modules (no Electron): URL rules, IPC
// argument and sender checks, the Google hand-off, permissions, settings,
// window placement, the cash drawer bytes and the updater configuration.
export default defineConfig({
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
