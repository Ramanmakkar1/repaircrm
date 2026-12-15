import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** Downloads are named after the product the shop knows, not its old code name. */
describe("CSV export file names", () => {
  const dir = path.join(process.cwd(), "app/api/exports");
  const routes = readdirSync(dir)
    .filter((name) => name.endsWith(".csv"))
    .map((name) => readFileSync(path.join(dir, name, "route.ts"), "utf8"));

  it("start with repairs-helper-, never repairpilot-", () => {
    expect(routes.length).toBeGreaterThanOrEqual(7);
    for (const source of routes) {
      expect(source).not.toMatch(/["`]repairpilot-/);
      expect(source).toMatch(/["`]repairs-helper-/);
    }
  });
});
