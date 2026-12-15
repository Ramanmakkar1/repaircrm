import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/(app)/settings/desktop-actions", () => ({
  createPairCodeAction: vi.fn(),
  revokeDesktopAction: vi.fn(),
}));

const { PairedPcList } = await import("@/components/diagnostics/desktop-pairing");

/**
 * Disconnect used to fire on the first tap. It cannot be undone from the
 * settings screen (the PC needs a new code), so it now opens a dialog first.
 */
describe("PC app: Disconnect", () => {
  const pc = { id: "pc_1", name: "Counter PC", personName: "Dana", mine: true, lastUsed: "Today", revoked: false };

  it("asks before disconnecting", () => {
    const html = renderToStaticMarkup(createElement(PairedPcList, { pcs: [pc] }));
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain("Disconnect");
  });

  it("shows a disconnected PC as a label, with nothing to press", () => {
    const html = renderToStaticMarkup(createElement(PairedPcList, { pcs: [{ ...pc, revoked: true }] }));
    expect(html).toContain("Disconnected");
    expect(html).not.toContain("<button");
  });
});
