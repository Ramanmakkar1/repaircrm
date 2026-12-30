import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CATALOG } from "@/lib/catalog/entries";

it("every built-in picture is a line icon, and each catalog entry has its own", () => {
  for (const folder of ["home", "products", "catalog"])
    for (const file of readdirSync(`public/images/${folder}`)) expect(file, folder).toMatch(/^[a-z0-9-]+\.svg$/);
  const drawings = CATALOG.map((entry) => readFileSync(`public${entry.image}`, "utf8"));
  for (const svg of drawings) expect(svg).toContain('stroke="#1b46b4"');
  expect(new Set(drawings).size).toBe(drawings.length);
});
