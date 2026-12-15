import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * "Find a part" from a quote. The parts-suppliers work put the button only in
 * the classic estimate header; Easy mode (the default) showed no way to it, so
 * a quote could not pull a supplier part in. The Easy "More" menu now carries
 * it, for quotes that can still be edited.
 */
describe("estimate screen: Find a part", () => {
  const page = readFileSync(path.join(process.cwd(), "app/(app)/estimates/[id]/page.tsx"), "utf8");
  const menu = readFileSync(path.join(process.cwd(), "components/billing/estimate-action-menu.tsx"), "utf8");

  it("Easy mode's More menu links to Find a part for an editable quote", () => {
    expect(page).toContain("findPartHref={canEdit ? `/inventory/find-part?estimateId=${estimate.id}` : null}");
    expect(menu).toMatch(/findPartHref \?[\s\S]*<Link href=\{findPartHref\}>[\s\S]*Find a part/);
  });
});
