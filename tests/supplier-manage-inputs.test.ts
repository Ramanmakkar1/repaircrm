import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The price list card swaps an uncontrolled file box for a controlled link box
 * when "Use a link" is chosen. Without distinct keys React reused the one
 * <input>, logging "A component is changing an uncontrolled input to be
 * controlled" on every switch. Both fields must keep their own key.
 */
describe("supplier price list source fields", () => {
  const source = readFileSync(path.join(process.cwd(), "components/suppliers/supplier-manage.tsx"), "utf8");

  it("keys the file field and the link field apart", () => {
    expect(source).toMatch(/<Field key="file"[^>]*label="Price list file"/);
    expect(source).toMatch(/<Field\s+key="url"\s+label="Price list link \(CSV\)"/);
  });

  it("says row, not rows, for one skipped row", () => {
    expect(source).toContain('props.lastImport.skipped === 1 ? "row" : "rows"');
  });
});
