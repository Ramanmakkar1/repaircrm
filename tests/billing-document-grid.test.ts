import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    createElement("a", { href, ...rest }, children),
}));

const { DocumentGrid } = await import("@/components/billing/document-cards");
const { RecordCard } = await import("@/components/ui/record-card");

const render = (...rows: React.ReactNode[]) => renderToStaticMarkup(createElement(DocumentGrid, null, rows) as never);
const row = (key: string, props: object) =>
  createElement("li", { key }, createElement(RecordCard, { href: `/x/${key}`, title: key, ...props } as never));

describe("DocumentGrid", () => {
  it("is one list panel of full-width rows, never columns of cards", () => {
    const out = render(row("a", {}));
    expect(out).toMatch(/^<ul[^>]*data-record-list/);
    expect(out).not.toMatch(/grid-cols-/);
    // The list, not the screen, decides when the columns fit.
    expect(out).toContain("@container");
  });

  it("keeps an empty cell for a null slot so the next columns still line up, and no cell for an unused one", () => {
    const filled = render(row("a", { status: "Sent", meta: "Oct 2", trailing: "$1" }));
    const gap = render(row("a", { status: null, meta: "Oct 2", trailing: "$1" }));
    const none = render(row("a", { meta: "Oct 2", trailing: "$1" }));
    expect(filled).toContain("@3xl:w-40");
    expect(gap).toContain("@3xl:w-40");
    expect(none).not.toContain("@3xl:w-40");
  });
});
