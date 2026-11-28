import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  computeRealOnboardingProgress,
  computeSetupProgress,
  defaultModulesForShopType,
  defaultShopProfile,
  DEMO_STORAGE_KEY,
  getShopTypePreset,
  isShopTypeId,
  parseStoredProfile,
  readShopProfile,
  SHOP_TYPE_IDS,
  SHOP_TYPE_LIST,
  storageKeyForScope,
  toggleWorkspaceModule,
  updateShopTypeForScope,
} from "@/lib/shop-profile-ui";
import {
  addSandboxPosItem,
  adjustSandboxPartQty,
  advanceSandboxTicket,
  approveSandboxQuote,
  checkoutSandboxPosCart,
  computeDemoMetrics,
  createInitialSandboxState,
  createSandboxTicket,
  decrementSandboxPosItem,
  getGuideStepsForShopType,
  markSandboxTicketPaid,
  nextTicketStatus,
} from "@/lib/demo-sandbox-data";
import { tailoredRail } from "@/components/shell/rail-items";
import { railCurrent } from "@/components/shell/app-rail";
import { phoneTabs } from "@/components/shell/mobile-navigation";
import { DemoBar } from "@/components/shell/demo-bar";
import { SetupProgressBar } from "@/components/onboarding/setup-progress-bar";
import { DemoIpadSandbox } from "@/components/demo/demo-ipad-sandbox";
import { DemoGuidePanel } from "@/components/demo/demo-guide-panel";

describe("4 repair shop type presets", () => {
  it("defines 4 distinct repair shop types with distinct workflows", () => {
    expect(SHOP_TYPE_IDS).toEqual([
      "phone_tablet",
      "computer_laptop",
      "console_microsoldering",
      "tv_electronics",
    ]);
    expect(SHOP_TYPE_LIST).toHaveLength(4);

    // Every shop type has a unique primary action label and demo shop name.
    const primaryLabels = new Set(SHOP_TYPE_LIST.map((p) => p.primaryAction.label));
    expect(primaryLabels.size).toBe(4);
    const demoNames = new Set(SHOP_TYPE_LIST.map((p) => p.demoShopName));
    expect(demoNames.size).toBe(4);
  });

  it("enables Counter POS by default only for Phone & Tablet, keeping retail POS tucked out for bench/console/TV", () => {
    expect(defaultModulesForShopType("phone_tablet").counter_pos).toBe(true);
    expect(defaultModulesForShopType("computer_laptop").counter_pos).toBe(false);
    expect(defaultModulesForShopType("console_microsoldering").counter_pos).toBe(false);
    expect(defaultModulesForShopType("tv_electronics").counter_pos).toBe(false);

    // Console & Micro-soldering has zero POS card in its primary counter cards.
    const consoleCards = getShopTypePreset("console_microsoldering").counterCards;
    expect(consoleCards.some((c) => c.href === "/pos")).toBe(false);
  });

  it("validates shop type ids safely", () => {
    for (const id of SHOP_TYPE_IDS) expect(isShopTypeId(id)).toBe(true);
    expect(isShopTypeId("unknown_shop")).toBe(false);
    expect(isShopTypeId(null)).toBe(false);
    expect(isShopTypeId(42)).toBe(false);
  });
});

describe("browser storage isolation and parsing", () => {
  it("isolates demo storage key from real shop storage keys", () => {
    const demoKey = storageKeyForScope({ kind: "demo" });
    const shopAKey = storageKeyForScope({ kind: "shop", shopId: "shop_a" });
    const shopBKey = storageKeyForScope({ kind: "shop", shopId: "shop_b" });

    expect(demoKey).toBe(DEMO_STORAGE_KEY);
    expect(shopAKey).not.toBe(demoKey);
    expect(shopAKey).not.toBe(shopBKey);
  });

  it("tolerates corrupt JSON, invalid shop types, and non-image logos", () => {
    expect(parseStoredProfile("{bad json")).toBeNull();
    expect(parseStoredProfile("[]")).toBeNull();
    expect(parseStoredProfile(null)).toBeNull();

    const parsed = parseStoredProfile(
      JSON.stringify({
        shopType: "bogus",
        setupCompleted: true,
        basics: {
          name: "QuickFix",
          phone: "555-0100",
          email: "hi@quickfix.test",
          logoDataUrl: "javascript:alert(1)",
        },
        enabledModules: { counter_pos: false },
      }),
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.shopType).toBe("phone_tablet");
    expect(parsed?.setupCompleted).toBe(true);
    expect(parsed?.basics.name).toBe("QuickFix");
    expect(parsed?.basics.logoDataUrl).toBeNull();
    expect(parsed?.enabledModules.counter_pos).toBe(false);
  });

  it("preserves fallback server phone/email when stored pre-setup profile has blank strings", () => {
    const parsed = parseStoredProfile(
      JSON.stringify({
        shopType: "computer_laptop",
        setupCompleted: false,
        basics: {
          name: "Northside Computer & Laptop",
          phone: "",
          email: "",
          address: "",
          taxRate: "",
          currency: "USD",
          logoDataUrl: null,
        },
      }),
      {
        name: "Demo Repair Shop",
        phone: "(512) 555-0142",
        email: "hello@demorepair.shop",
        taxRate: "8.25",
      },
    );

    expect(parsed?.basics.name).toBe("Northside Computer & Laptop");
    expect(parsed?.basics.phone).toBe("(512) 555-0142");
    expect(parsed?.basics.email).toBe("hello@demorepair.shop");
    expect(parsed?.basics.taxRate).toBe("8.25");
  });
});

describe("owner setup progress calculation", () => {
  it("computes remaining milestones and points to the next incomplete task", () => {
    const base = defaultShopProfile("computer_laptop", {
      name: "Northside PC",
      phone: "555-0199",
      email: "owner@northside.test",
    });
    const afterWizard = { ...base, setupCompleted: true };

    const progress = computeSetupProgress(afterWizard);
    expect(progress.totalCount).toBe(5);
    expect(progress.completedCount).toBe(3);
    expect(progress.allDone).toBe(false);
    expect(progress.nextTask?.id).toBe("shop_logo");
    expect(progress.nextTask?.href).toBe("/setup?step=2");
  });

  it("treats explicit 0% tax rate as configured and respects serverMeta.hasEmail", () => {
    const zeroTax = {
      ...defaultShopProfile("phone_tablet", {
        name: "Oregon Fix",
        phone: "555-0188",
        email: "",
        taxRate: "0",
        logoDataUrl: "data:image/png;base64,AAAA",
      }),
      setupCompleted: true,
    };
    const progress = computeSetupProgress(zeroTax, { hasEmail: true });
    expect(progress.completedCount).toBe(5);
    expect(progress.allDone).toBe(true);
  });

  it("marks allDone when all 5 setup milestones are satisfied", () => {
    const complete = {
      ...defaultShopProfile("phone_tablet", {
        name: "Apex Mobile",
        phone: "555-0123",
        email: "team@apex.test",
        taxRate: "8.25",
        logoDataUrl: "data:image/png;base64,AAAA",
      }),
      setupCompleted: true,
    };

    const progress = computeSetupProgress(complete);
    expect(progress.completedCount).toBe(5);
    expect(progress.allDone).toBe(true);
    expect(progress.nextTask).toBeNull();
  });
});

describe("uncluttered tailored sidebar & strict TECH privacy", () => {
  it.each(SHOP_TYPE_IDS)(
    "keeps exactly 5 top-level core items for OWNER on %s and tucks advanced tools under More tools",
    (shopType) => {
      const rail = tailoredRail("OWNER", shopType, defaultModulesForShopType(shopType));
      expect(rail.core).toHaveLength(5);
      expect(rail.core[0]?.href).toBe("/counter");

      const moreHrefs = rail.more.map((i) => i.href);
      expect(moreHrefs).toContain("/marketing");
      expect(moreHrefs).toContain("/invoices/recurring");
      expect(moreHrefs).toContain("/inventory/vendors");
      expect(moreHrefs).toContain("/display");
      expect(moreHrefs).toContain("/settings/assistant");
      expect(moreHrefs).toContain("/settings?tab=integrations");
    },
  );

  it.each(SHOP_TYPE_IDS)(
    "never exposes financial or owner-only routes to TECH on %s",
    (shopType) => {
      const rail = tailoredRail("TECH", shopType, defaultModulesForShopType(shopType));
      const allHrefs = [
        ...rail.core.map((i) => i.href),
        ...rail.more.map((i) => i.href),
      ];
      for (const forbidden of [
        "/pos",
        "/invoices",
        "/invoices/recurring",
        "/estimates",
        "/inventory/vendors",
        "/inventory/purchase-orders",
        "/settings?tab=integrations",
      ]) {
        expect(allHrefs).not.toContain(forbidden);
      }
      expect(allHrefs).toContain("/tickets");
      expect(allHrefs).toContain("/counter");
      // Short labels fit cleanly on the slim 96px rail without truncating "Appointments".
      const apptItem = rail.core.find((i) => i.href === "/appointments");
      if (apptItem) {
        expect(apptItem.shortLabel).toBe("Booking");
      }
    },
  );

  it("highlights Settings (not Accounting sync) on /settings and /settings?tab=shop", () => {
    const rail = tailoredRail("OWNER", "phone_tablet", defaultModulesForShopType("phone_tablet"));
    const all = [...rail.core, ...rail.more, rail.settings];
    expect(railCurrent(all, "/settings")).toBe("/settings");
    expect(railCurrent(all, "/settings", "tab=shop")).toBe("/settings");
    expect(railCurrent(all, "/settings", "tab=integrations")).toBe("/settings?tab=integrations");
    expect(railCurrent(all, "/invoices/recurring")).toBe("/invoices/recurring");
  });

  it("never falls back to 'Demo Repair Shop' in demo scope and marks shop_type done once picked", () => {
    const freshDemo = readShopProfile(
      { kind: "demo" },
      { name: "Demo Repair Shop", phone: "555-0100", email: "demo@repairpilot.app" },
    );
    expect(freshDemo.basics.name).toBe("Apex Phone & Tablet Repair");

    const pickedDemo = {
      ...defaultShopProfile("computer_laptop", {
        name: "Northside Computer & Laptop",
        phone: "555-0100",
        email: "demo@repairpilot.app",
      }),
      updatedAt: "2026-11-28T12:00:00.000Z",
    };
    const progress = computeSetupProgress(pickedDemo, { taxRateBps: 825 });
    expect(progress.steps.find((s) => s.id === "shop_type")?.done).toBe(true);
    expect(progress.nextTask?.id).not.toBe("shop_type");

    // Non-numeric garbage tax string is NOT accepted as valid tax.
    const badTax = computeSetupProgress(
      defaultShopProfile("phone_tablet", {
        name: "FixLab",
        phone: "555-0100",
        email: "hi@fixlab.test",
        taxRate: "8abc",
      }),
    );
    expect(badTax.steps.find((s) => s.id === "tax_currency")?.done).toBe(false);
  });

  it("keeps TECH counter subtitles free of checkout, quote, and invoicing phrasing", () => {
    for (const preset of SHOP_TYPE_LIST) {
      expect(preset.techCounterSubtitle).not.toMatch(/checkout|quote|invoic|sale|pos/i);
    }
  });

  it("updates core sidebar and mobile bottom bar when Quotes or POS modules are disabled", () => {
    const railNoQuotes = tailoredRail("OWNER", "computer_laptop", {
      ...defaultModulesForShopType("computer_laptop"),
      quotes_estimates: false,
      parts_stock: false,
    });
    expect(railNoQuotes.core.map((i) => i.href)).not.toContain("/estimates");
    expect(railNoQuotes.core.map((i) => i.href)).toContain("/invoices");
    expect(railNoQuotes.core.map((i) => i.href)).not.toContain("/inventory");
    expect(railNoQuotes.core).toHaveLength(5);

    const consoleTabs = phoneTabs("OWNER", "console_microsoldering", defaultModulesForShopType("console_microsoldering"));
    expect(consoleTabs.map((t) => t.href)).not.toContain("/pos");
    expect(consoleTabs.map((t) => t.href)).toContain("/estimates");

    const techTabs = phoneTabs("TECH", "phone_tablet", defaultModulesForShopType("phone_tablet"));
    expect(techTabs.map((t) => t.href)).not.toContain("/pos");
    expect(techTabs.map((t) => t.href)).not.toContain("/estimates");
    expect(techTabs.map((t) => t.href)).toContain("/customers");
  });
});

describe("strict Demo Bar & Setup Progress Bar guards", () => {
  it("never renders DemoBar outside demo context", () => {
    expect(renderToStaticMarkup(createElement(DemoBar))).toBe("");
  });

  it("never renders SetupProgressBar for TECH or FRONT_DESK", () => {
    expect(renderToStaticMarkup(createElement(SetupProgressBar, { role: "TECH" }))).toBe("");
    expect(renderToStaticMarkup(createElement(SetupProgressBar, { role: "FRONT_DESK" }))).toBe("");
  });
});

describe("real 5-step /setup progress sync for /counter", () => {
  it("maps the 5 real setup steps in order and points to the next incomplete step", () => {
    const progress = computeRealOnboardingProgress({
      completed: ["shop"],
      skipped: [],
      finishedAt: null,
      shopName: "Apex Mobile",
      shopPhone: "555-0100",
      shopTaxRateBps: 825,
      teamCount: 1,
      productCount: 0,
      stripeConnected: false,
    });

    expect(progress.totalCount).toBe(5);
    expect(progress.completedCount).toBe(1);
    expect(progress.allDone).toBe(false);
    expect(progress.nextTask).toMatchObject({
      id: "team",
      nextLabel: "Your team",
      href: "/setup?step=team",
    });
    expect(progress.steps.map((s) => s.label)).toEqual([
      "Your shop",
      "Your team",
      "Getting paid",
      "Your first items",
      "Ready",
    ]);
  });

  it("recognizes live DB progress (teamCount, productCount, stripeConnected, finishedAt)", () => {
    const partial = computeRealOnboardingProgress({
      completed: [],
      skipped: [],
      finishedAt: null,
      shopName: "Northside PC",
      shopPhone: "555-0142",
      shopTaxRateBps: 750,
      teamCount: 3,
      productCount: 0,
      stripeConnected: false,
    });
    expect(partial.completedCount).toBe(2);
    expect(partial.nextTask?.id).toBe("payments");
    expect(partial.nextTask?.href).toBe("/setup?step=payments");

    const done = computeRealOnboardingProgress({
      completed: ["shop", "team", "payments", "items", "ready"],
      skipped: [],
      finishedAt: "2026-11-28T12:00:00.000Z",
      shopName: "Northside PC",
      shopPhone: "555-0142",
      shopTaxRateBps: 750,
      teamCount: 3,
      productCount: 5,
      stripeConnected: true,
    });
    expect(done.completedCount).toBe(5);
    expect(done.allDone).toBe(true);
    expect(done.nextTask).toBeNull();
  });
});

describe("self-contained interactive /demo iPad sandbox (zero DB writes)", () => {
  it.each(SHOP_TYPE_IDS)(
    "provides realistic tickets, parts, and 5 tailored guide steps for %s",
    (shopType) => {
      const state = createInitialSandboxState(shopType);
      const steps = getGuideStepsForShopType(shopType);
      const metrics = computeDemoMetrics(state);

      expect(state.tickets.length).toBeGreaterThanOrEqual(4);
      expect(state.parts.length).toBeGreaterThanOrEqual(4);
      expect(steps).toHaveLength(5);
      expect(steps[0]?.title).toBe("Your tailored counter");
      expect(steps[4]?.title).toBe("Free explore unlocked");
      expect(metrics.open).toBeGreaterThan(0);

      if (shopType === "phone_tablet") {
        expect(state.posItems.length).toBeGreaterThan(0);
      } else {
        expect(state.posItems).toHaveLength(0);
      }
    },
  );

  it("supports creating repairs, advancing statuses, approving quotes, paying, stock edits, and POS checkout in memory", () => {
    let state = createInitialSandboxState("phone_tablet");
    const initialCount = state.tickets.length;

    // Create ticket (handles blank fields cleanly via safe defaults)
    const { state: withTicket, created } = createSandboxTicket(state, {
      customerName: "Taylor Brooks",
      device: "iPhone 16 Pro",
      issue: "Cracked screen",
      priceDollars: "249.50",
    });
    state = withTicket;
    expect(state.tickets).toHaveLength(initialCount + 1);
    expect(created.priceCents).toBe(24950);
    expect(created.status).toBe("Checked In");
    expect(created.quoteStatus).toBe("PENDING");

    // Approve quote moves Checked In -> In Progress
    state = approveSandboxQuote(state, created.id);
    expect(state.tickets[0]?.quoteStatus).toBe("APPROVED");
    expect(state.tickets[0]?.status).toBe("In Progress");

    // Advance status through workflow
    expect(nextTicketStatus("Ready for Pickup")).toBe("Picked Up");
    expect(nextTicketStatus("Picked Up")).toBe("Picked Up");
    state = advanceSandboxTicket(state, created.id, "Ready for Pickup");
    expect(state.tickets[0]?.status).toBe("Ready for Pickup");

    // Mark paid updates collected total
    const beforeCollected = computeDemoMetrics(state).collectedCents;
    state = markSandboxTicketPaid(state, created.id);
    expect(state.tickets[0]?.paid).toBe(true);
    expect(computeDemoMetrics(state).collectedCents).toBe(beforeCollected + 24950);

    // Adjust part quantity clamps cleanly at 0
    const partId = state.parts[0]!.id;
    state = adjustSandboxPartQty(state, partId, -999);
    expect(state.parts[0]?.qty).toBe(0);
    state = adjustSandboxPartQty(state, partId, 5);
    expect(state.parts[0]?.qty).toBe(5);

    // POS cart add, decrement, and checkout
    const posId = state.posItems[0]!.id;
    state = addSandboxPosItem(state, posId);
    state = addSandboxPosItem(state, posId);
    expect(state.posCart[0]?.qty).toBe(2);
    state = decrementSandboxPosItem(state, posId);
    expect(state.posCart[0]?.qty).toBe(1);
    const sale = checkoutSandboxPosCart(state);
    expect(sale.itemCount).toBe(1);
    expect(sale.totalCents).toBe(state.posItems[0]!.priceCents);
    expect(sale.state.posCart).toHaveLength(0);

    // Empty cart checkout is a safe no-op
    const emptyCheckout = checkoutSandboxPosCart(sale.state);
    expect(emptyCheckout.itemCount).toBe(0);
    expect(emptyCheckout.totalCents).toBe(0);
  });

  it("hides financial nav & prices inside the iPad sandbox when TECH role preview is active", () => {
    const state = createInitialSandboxState("phone_tablet");
    const noop = () => {};

    const techHtml = renderToStaticMarkup(
      createElement(DemoIpadSandbox, {
        state,
        activeView: "counter",
        selectedTicketId: state.tickets[0]!.id,
        newRepairOpen: false,
        rolePreview: "TECH",
        ticketFilter: "ALL",
        highlightPulse: false,
        onChangeView: noop,
        onSelectTicket: noop,
        onSetTicketFilter: noop,
        onSetNewRepairOpen: noop,
        onChangeRolePreview: noop,
        onCreateTicket: noop,
        onAdvanceTicket: noop,
        onApproveQuote: noop,
        onMarkPaid: noop,
        onAdjustPartQty: noop,
        onAddPosItem: noop,
        onDecrementPosItem: noop,
        onCheckoutPos: noop,
      }),
    );

    expect(techHtml).not.toContain('data-ipad-nav="quotes_pos"');
    expect(techHtml).not.toContain("$219.00");
    expect(techHtml).toContain("TECH view");

    const guideHtml = renderToStaticMarkup(
      createElement(DemoGuidePanel, {
        steps: getGuideStepsForShopType("console_microsoldering"),
        currentIndex: 3,
        shopTypeName: "Console & Board Lab",
        rolePreview: "OWNER",
        onSelectStep: noop,
        onNext: noop,
        onBack: noop,
        onShowMe: noop,
        onSkip: noop,
        onToggleRolePreview: noop,
      }),
    );
    expect(guideHtml).toContain("Customer approval &amp; payment");
    expect(guideHtml).toContain("Skip guide &amp; explore freely");
    // Mobile bottom sheet starts collapsed so the iPad is visible right away.
    expect(guideHtml).toContain('data-mobile-expanded="false"');
  });

  it("preserves customized workspace modules when re-saving the same shop type in /setup", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
      dispatchEvent: () => true,
    };

    try {
      const scope = { kind: "shop" as const, shopId: "shop_real_1" };
      // Owner customizes appointments ON for phone_tablet (default is false)
      const customized = toggleWorkspaceModule(scope, "appointments", true);
      expect(customized.enabledModules.appointments).toBe(true);

      // Re-saving Step 1 with the SAME shopType preserves custom module toggles
      const afterSameSave = updateShopTypeForScope(scope, "phone_tablet");
      expect(afterSameSave.enabledModules.appointments).toBe(true);

      // Switching to a DIFFERENT shopType applies that new shop type's defaults
      const afterSwitch = updateShopTypeForScope(scope, "console_microsoldering");
      expect(afterSwitch.shopType).toBe("console_microsoldering");
      expect(afterSwitch.enabledModules.counter_pos).toBe(false);
      expect(afterSwitch.enabledModules.appointments).toBe(false);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
