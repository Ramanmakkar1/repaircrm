import { describe, expect, it } from "vitest";

import {
  decideNavigation,
  deepLinkFromArgv,
  isAppUrl,
  isSafeExternalUrl,
  parseDeepLink,
  printKindForPath,
  safeAppPath,
  ticketIdFromUrl,
} from "../src/main/urls";

const APP = "https://repairshelper.com";

describe("what may load inside the app window", () => {
  it("keeps the shop's own site, sends Google sign-in to the browser", () => {
    expect(decideNavigation(`${APP}/tickets/abc`, APP)).toBe("allow");
    expect(decideNavigation(`${APP}/api/auth/google/start?intent=signin`, APP)).toBe("google-sign-in");
    expect(decideNavigation("https://accounts.google.com/o/oauth2/v2/auth?x=1", APP)).toBe("external");
  });

  it("does not trust look-alike hosts, other ports or plain http", () => {
    expect(decideNavigation("https://repairshelper.com.evil.example/", APP)).toBe("external");
    expect(decideNavigation("https://evil.example/?u=https://repairshelper.com", APP)).toBe("external");
    expect(decideNavigation("http://repairshelper.com/counter", APP)).toBe("external");
    expect(decideNavigation("https://repairshelper.com:8443/counter", APP)).toBe("external");
    expect(isAppUrl(`${APP}/x`, APP)).toBe(true);
    expect(isAppUrl("https://evil.example/x", APP)).toBe(false);
  });

  it("lets Stripe's hosted pages open in the app, nothing else of Stripe's", () => {
    expect(decideNavigation("https://checkout.stripe.com/c/pay/cs_test", APP)).toBe("allow");
    expect(decideNavigation("https://billing.stripe.com/p/session/x", APP)).toBe("allow");
    expect(decideNavigation("http://checkout.stripe.com/c/pay", APP)).toBe("external");
    expect(decideNavigation("https://dashboard.stripe.com/", APP)).toBe("external");
  });

  it("blocks schemes that should never be followed", () => {
    for (const url of ["javascript:alert(1)", "file:///C:/Windows/System32/calc.exe", "data:text/html,hi", "repairshelper://pos", "ms-settings:", "not a url"]) {
      expect(decideNavigation(url, APP)).toBe("block");
    }
  });

  it("hands only web, mail and phone links to the OS", () => {
    expect(isSafeExternalUrl("https://example.com/a")).toBe(true);
    expect(isSafeExternalUrl("mailto:help@example.com")).toBe(true);
    expect(isSafeExternalUrl("tel:+15875550100")).toBe(true);
    expect(isSafeExternalUrl("https://user:pass@example.com/")).toBe(false);
    expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeExternalUrl("smb://host/share")).toBe(false);
    expect(isSafeExternalUrl("ms-msdt:/id")).toBe(false);
  });
});

describe("same-site paths", () => {
  it("accepts app paths and refuses tricks", () => {
    expect(safeAppPath("/tickets/abc?tab=notes")).toBe("/tickets/abc?tab=notes");
    for (const bad of ["//evil.example", "/\\evil", "https://x", "/a/../api/x", "/api/auth/native/complete", "/api", "", "/x\n", 5, null]) {
      expect(safeAppPath(bad)).toBeNull();
    }
    expect(safeAppPath(`/${"a".repeat(3000)}`)).toBeNull();
  });

  it("finds the repair a page belongs to", () => {
    expect(ticketIdFromUrl(`${APP}/tickets/cmabc123`, APP)).toBe("cmabc123");
    expect(ticketIdFromUrl(`${APP}/tickets/cmabc123/upload?x=1`, APP)).toBe("cmabc123");
    expect(ticketIdFromUrl(`${APP}/tickets/new`, APP)).toBeNull();
    expect(ticketIdFromUrl(`${APP}/tickets`, APP)).toBeNull();
    expect(ticketIdFromUrl("https://evil.example/tickets/cmabc123", APP)).toBeNull();
    expect(ticketIdFromUrl(`${APP}/tickets/a%2F..`, APP)).toBeNull();
  });

  it("sends each print page to the right printer", () => {
    expect(printKindForPath("/print/receipts/inv_1")).toBe("receipt");
    expect(printKindForPath("/print/labels/prod_1")).toBe("label");
    expect(printKindForPath("/inventory/prod_1/label")).toBe("label");
    expect(printKindForPath("/print/tickets/t_1")).toBe("ticket");
    expect(printKindForPath("/print/invoices/inv_1")).toBe("document");
    expect(printKindForPath("/print/diagnostics/dx_1")).toBe("document");
    expect(printKindForPath("/tickets/t_1")).toBeNull();
  });
});

describe("repairshelper:// links", () => {
  it("reads the Google hand-off, with a safe next path", () => {
    const handoff = "eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIn0..iv123.cipher_text-abc.tag";
    expect(parseDeepLink(`repairshelper://google-auth?handoff=${handoff}&next=%2Fcounter`)).toEqual({ kind: "google-auth", handoff, next: "/counter" });
    expect(parseDeepLink("repairshelper://google-auth?next=https%3A%2F%2Fevil.example")).toEqual({ kind: "google-auth", handoff: null, next: "/" });
    expect(parseDeepLink("repairshelper://google-auth?handoff=%3Cscript%3E&next=/")).toMatchObject({ handoff: null });
  });

  it("opens only staff screens", () => {
    expect(parseDeepLink("repairshelper://open/tickets/cm123")).toEqual({ kind: "open", path: "/tickets/cm123" });
    expect(parseDeepLink("repairshelper://open/pos?x=1")).toEqual({ kind: "open", path: "/pos?x=1" });
    expect(parseDeepLink("repairshelper://open/api/desktop/pair-code")).toBeNull();
    expect(parseDeepLink("repairshelper://open/s/some-shop")).toBeNull();
    expect(parseDeepLink("repairshelper://open//evil.example")).toBeNull();
  });

  it("knows its few actions and nothing else", () => {
    expect(parseDeepLink("repairshelper://diagnose?ticket=cm123")).toEqual({ kind: "diagnose", ticketId: "cm123" });
    expect(parseDeepLink("repairshelper://diagnose?ticket=../x")).toEqual({ kind: "diagnose", ticketId: null });
    expect(parseDeepLink("repairshelper://new-repair")).toEqual({ kind: "new-repair" });
    expect(parseDeepLink("REPAIRSHELPER://POS")).toEqual({ kind: "pos" });
    expect(parseDeepLink("repairshelper://format-c")).toBeNull();
    expect(parseDeepLink("https://repairshelper.com/pos")).toBeNull();
    expect(parseDeepLink(42)).toBeNull();
  });

  it("finds the link Windows passes on the command line", () => {
    expect(deepLinkFromArgv(["app.exe", "--hidden", "repairshelper://pos"])).toBe("repairshelper://pos");
    expect(deepLinkFromArgv(["app.exe", "--allow-file-access"])).toBeNull();
  });
});
