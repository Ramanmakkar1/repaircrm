import { readFileSync } from "node:fs";
import path from "node:path";

import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/app/(app)/inventory/reorder/actions", () => ({ createReorderDraftsAction: vi.fn() }));

const { ReorderForm } = await import("@/components/suppliers/reorder-form");

/**
 * After "Create draft orders" the refresh empties the low-stock list. The page
 * used to swap the form for its "Nothing needs reordering" card at that point,
 * unmounting the form before its "Draft orders ready to check" links could
 * show, so the owner was left with a toast and no way to the new orders.
 * The form now owns the empty state and stays mounted.
 */
describe("ReorderForm", () => {
  it("shows the page's empty state itself when nothing is low", () => {
    const html = renderToStaticMarkup(React.createElement(ReorderForm, { items: [], empty: React.createElement("p", null, "Nothing needs reordering") }));
    expect(html).toContain("Nothing needs reordering");
  });

  it("is always mounted by the reorder page, never swapped out for the empty card", () => {
    const page = readFileSync(path.join(process.cwd(), "app/(app)/inventory/reorder/page.tsx"), "utf8");
    expect(page).not.toMatch(/plan\.items\.length === 0 \?/);
    expect(page).toMatch(/<ReorderForm[\s\S]*empty=/);
  });
});
