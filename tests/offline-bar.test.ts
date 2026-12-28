import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfflineBar } from "@/components/shell/offline-bar";

describe("no-internet strip", () => {
  it("is silent from the server, with the live region already in the page", () => {
    const html = renderToStaticMarkup(createElement(OfflineBar));
    expect(html).toContain('role="status"');
    expect(html).not.toContain("No internet");
  });
});
