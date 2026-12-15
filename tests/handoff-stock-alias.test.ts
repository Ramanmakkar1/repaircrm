import { describe, expect, it } from "vitest";

import { stockAliasHref } from "@/components/inventory/format";

describe("/inventory?stock=low (QA hand-off 11)", () => {
  it("is sent to the real low-stock list, keeping the other filters", () => {
    expect(stockAliasHref({ stock: "low" })).toBe("/inventory?filter=low");
    expect(stockAliasHref({ stock: "out", q: "screen" })).toBe("/inventory?q=screen&filter=out");
    expect(stockAliasHref({ stock: "low", filter: "inactive" })).toBe("/inventory?filter=inactive");
    expect(stockAliasHref({ stock: "nonsense" })).toBe("/inventory");
  });

  it("leaves an ordinary address alone", () => {
    expect(stockAliasHref({ filter: "low" })).toBeNull();
    expect(stockAliasHref({})).toBeNull();
  });
});
