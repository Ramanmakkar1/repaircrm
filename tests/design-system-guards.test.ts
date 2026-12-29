import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { areaLabel } from "@/lib/shop-profile-ui";
import { activeCoreHref, tailoredRail } from "@/components/shell/rail-items";
import { DEFAULT_DEVICE_KINDS, deviceKindsForShopType, problemExampleForShopType } from "@/lib/intake-options";
import { ART, artKeyFromSrc } from "@/components/ui/art";

const root = path.resolve(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(path.join(root, dir)).flatMap((name) => {
    const rel = path.join(dir, name);
    return statSync(path.join(root, rel)).isDirectory() ? files(rel) : /\.(tsx?|css)$/.test(name) ? [rel] : [];
  });
}

/** The signed-in app: its pages and the components they are made of (not the marketing site, portal or print). */
const APP = [...files("app/(app)"), ...files("components")].filter(
  (file) => !/components[\\/](landing|landing-home|marketing|seo|demo|portal|public|brand|legal)[\\/]/.test(file),
);

describe("one name per area, the same in the rail, the tab bar and the title", () => {
  it("says Repairs and Stock in every shop type", () => {
    expect(areaLabel("computer_laptop", "/tickets", "Repairs")).toBe("Repairs");
    expect(areaLabel("computer_laptop", "/inventory", "Stock")).toBe("Stock");
    expect(areaLabel("console_microsoldering", "/inventory", "Stock")).toBe("Stock");
    expect(areaLabel("phone_tablet", "/tickets?status=Ready", "Repairs")).toBe("Repairs");
    expect(areaLabel("phone_tablet", "/reports", "Reports")).toBe("Reports");
  });

  it("calls Home 'Home' and selling 'POS' for every shop type", () => {
    for (const type of ["phone_tablet", "computer_laptop", "console_microsoldering", "tv_electronics"] as const) {
      const core = tailoredRail("OWNER", type).core;
      expect(core[0].label, type).toBe("Home");
      expect(core.map((item) => item.label), type).not.toContain("Sales");
      expect(core.map((item) => item.label), type).not.toContain("Components");
    }
  });

  it("lights exactly one core place for every screen", () => {
    const core = tailoredRail("OWNER", "phone_tablet").core;
    expect(activeCoreHref(core, "/invoices/i1")).toBe("/pos");
    expect(activeCoreHref(core, "/appointments")).toBe("/tickets");
    expect(activeCoreHref(core, "/tickets/t1")).toBe("/tickets");
    expect(activeCoreHref(core, "/counter/tools")).toBe("/counter");
    expect(activeCoreHref(core, "/settings")).toBe("/counter");
  });
});

describe("check-in fits the shop", () => {
  it("puts the shop's own devices first in the standard list, Other last", () => {
    const consoleKinds = deviceKindsForShopType(DEFAULT_DEVICE_KINDS, "console_microsoldering").map((kind) => kind.type);
    expect(consoleKinds.slice(0, 2)).toEqual(["Game console", "Handheld console"]);
    expect(consoleKinds.at(-1)).toBe("Other");
    expect(deviceKindsForShopType(DEFAULT_DEVICE_KINDS, "tv_electronics")[0].type).toBe("Television");
    expect(deviceKindsForShopType(DEFAULT_DEVICE_KINDS, "computer_laptop")[0].type).toBe("Laptop");
    expect(consoleKinds).toHaveLength(DEFAULT_DEVICE_KINDS.length);
  });

  it("never re-orders a list the shop edited", () => {
    const edited = [...DEFAULT_DEVICE_KINDS].reverse();
    expect(deviceKindsForShopType(edited, "console_microsoldering")).toBe(edited);
  });

  it("gives an example in the shop's own kind of work", () => {
    expect(problemExampleForShopType("console_microsoldering")).toContain("HDMI");
    expect(problemExampleForShopType(undefined)).toContain("iPhone");
  });
});

describe("design guards", () => {
  it("has an icon for every decorative picture file", () => {
    for (const folder of ["home", "products"]) {
      for (const file of readdirSync(path.join(root, "public/images", folder))) {
        expect(artKeyFromSrc(`/images/${folder}/${file}`), file).toBe(file.replace(/\.webp$/, ""));
      }
    }
    expect(Object.keys(ART).length).toBeGreaterThan(40);
  });

  it("draws no decorative Home picture as an <Image> (devices and parts are photos)", () => {
    for (const file of APP) {
      const source = readFileSync(path.join(root, file), "utf8");
      expect(source, file).not.toMatch(/<Image[^>]*src=["{`]+\/images\/home\//);
    }
  });

  it("keeps raw white boxes to signatures, the email preview, QR codes and Google's own button", () => {
    const allowed = /(estimates|invoices)[\\/]\[id\][\\/]page\.tsx|signature-dialog|send-dialog|share-link|google-button|[\\/]scan[\\/]/;
    for (const file of APP) {
      if (allowed.test(file)) continue;
      const source = readFileSync(path.join(root, file), "utf8");
      expect(source, file).not.toMatch(/\bbg-white\b/);
    }
  });

  it("keeps toasts bottom-right, except bottom-center on the till (Sell and check-in)", () => {
    const toaster = readFileSync(path.join(root, "components/ui/toaster.tsx"), "utf8");
    expect(toaster).toContain('position={till ? "bottom-center" : "bottom-right"}');
    expect(toaster).toContain('const till = path === "/pos" || path === "/tickets/new";');
    expect(toaster).not.toContain("top-center");
  });

  it("uses one action colour, the brand blue, in Light and Dark (DESIGN.md)", () => {
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    expect(css.match(/--accent: #1b46b4;/g)?.length).toBe(1);
    expect(css.match(/--accent: #3564dc;/g)?.length).toBe(2);
    expect(css).not.toMatch(/--accent: #111111;/);
    expect(css).not.toMatch(/--accent: #2563eb;/);
  });
});

describe("pinned bottom bars", () => {
  it("sit above the tab bar on a phone, on the bottom edge from md where the rail takes over", () => {
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    // The tab bar is 4rem and its hairline, plus the device's bottom inset (env, or the variable Android's WebView gets).
    expect(css).toMatch(/--rf-inset-bottom: max\(env\(safe-area-inset-bottom\), var\(--safe-area-inset-bottom, 0px\)\)/);
    expect(css).toMatch(/--rf-tabbar: calc\(4rem \+ 1px \+ var\(--rf-inset-bottom\)\)/);
    expect(css).toMatch(/@media \(min-width: 48rem\) \{[^@]*--rf-tabbar: 0px/);
    expect(css).toMatch(/\.rf-sticky-bar \{[^}]*bottom: var\(--rf-tabbar\)/);
  });

  it("never hard-code the old phone-only offset", () => {
    for (const file of APP) {
      const source = readFileSync(path.join(root, file), "utf8");
      // A `sticky` bar with a hand-worked offset floats mid-page: <main> has bottom padding. Use StickyActionBar.
      expect(source, file).not.toMatch(/bottom-\[calc\(4(?:\.5)?rem\+env\(safe-area-inset-bottom\)\)\]/);
    }
  });
});
