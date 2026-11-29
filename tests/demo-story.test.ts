import { describe, expect, it } from "vitest";

import {
  STAGES,
  createDemoState,
  currentBeat,
  demoReducer,
  fastForward,
  getCoreSteps,
  getExtraStories,
  getPart,
  getStoryPreset,
  getStoryRepair,
  playStep,
  stageOf,
  stepDone,
  todayFigures,
  type DemoAction,
  type DemoState,
} from "@/lib/demo-story";
import { SHOP_TYPE_IDS } from "@/lib/shop-profile-ui";

function runSetup(state: DemoState, actions: DemoAction[] | undefined): DemoState {
  return (actions ?? []).reduce(demoReducer, state);
}

describe("demo story presets", () => {
  it.each(SHOP_TYPE_IDS)("%s preset is complete and internally consistent", (shopType) => {
    const preset = getStoryPreset(shopType);
    expect(preset.devices).toHaveLength(4);
    expect(preset.problems).toHaveLength(4);
    expect(preset.devices.some((d) => d.id === preset.storyPick.deviceId)).toBe(true);
    expect(preset.problems.some((p) => p.id === preset.storyPick.problemId)).toBe(true);
    for (const problem of preset.problems) {
      expect(preset.parts.some((p) => p.id === problem.partId)).toBe(true);
    }
    expect(preset.parts.find((p) => p.id === preset.waitingPartId)?.qty).toBe(0);
    expect(preset.seeds.filter((s) => s.status === "Waiting for Parts")).toHaveLength(1);
    expect(preset.labels.primary.length).toBeGreaterThan(0);
    // Only phone shops have the register by default, matching the real presets.
    expect(preset.labels.sales !== null).toBe(shopType === "phone_tablet");
  });

  it("uses the same five stage words everywhere", () => {
    expect(STAGES.map((s) => s.label)).toEqual(["Checked in", "Approved", "Repairing", "Ready", "Collected"]);
  });
});

describe("core story", () => {
  it.each(SHOP_TYPE_IDS)("%s: every step completes through its own taps, in order", (shopType) => {
    const steps = getCoreSteps(shopType);
    expect(steps.map((s) => s.stage)).toEqual(STAGES.map((s) => s.id));

    let state = createDemoState(shopType);
    expect(state.view).toBe("counter");

    for (const step of steps) {
      expect(stepDone(step, state)).toBe(false);
      for (const beat of step.beats) {
        // The beat we expect is the one the guide would show.
        expect(currentBeat(step, state)?.coach).toBe(beat.coach);
        expect(beat.hint).toContain("{label}");
        const action = beat.action(state);
        expect(action).not.toBeNull();
        const next = demoReducer(state, action!);
        expect(next).not.toBe(state);
        state = next;
        expect(beat.done(state)).toBe(true);
      }
      expect(stepDone(step, state)).toBe(true);
      expect(stageOf(getStoryRepair(state)!)).toBe(step.stage);
      for (const a of step.settle?.(state) ?? []) state = demoReducer(state, a);
    }

    const repair = getStoryRepair(state)!;
    expect(repair.status).toBe("Resolved");
    expect(repair.paid).toBe(true);
    expect(state.phone.messages.map((m) => m.kind)).toEqual(["estimate", "ready", "receipt", "review"]);
  });

  it("takes the story part off stock exactly once when the repair starts", () => {
    const steps = getCoreSteps("phone_tablet");
    let state = fastForward("phone_tablet", 2);
    expect(getPart(state, "oled")?.qty).toBe(6);
    state = playStep(steps[2]!, state);
    expect(getPart(state, "oled")?.qty).toBe(5);
    // Replaying start does nothing.
    const again = demoReducer(state, { type: "startRepair", repairId: state.storyRepairId! });
    expect(getPart(again, "oled")?.qty).toBe(5);
  });

  it("texts the real pickup wording when marked ready", () => {
    const state = fastForward("phone_tablet", 4);
    const ready = state.phone.messages.find((m) => m.kind === "ready");
    expect(ready?.text).toBe(
      "Hi Jordan, your device is repaired and ready to collect from Apex Phone & Tablet Repair. Please bring ticket #1052 with you. See you soon!",
    );
  });

  it("adds the paid repair to today's takings", () => {
    const before = todayFigures(fastForward("phone_tablet", 4));
    const after = todayFigures(fastForward("phone_tablet", 5));
    expect(after.takingsCents - before.takingsCents).toBe(18900);
    expect(before.owedCents - after.owedCents).toBe(18900);
  });

  it.each(SHOP_TYPE_IDS)("%s: fastForward(n) matches playing n steps", (shopType) => {
    const steps = getCoreSteps(shopType);
    let state = createDemoState(shopType);
    for (let n = 0; n <= steps.length; n += 1) {
      const ff = fastForward(shopType, n);
      expect(ff.repairs).toEqual(state.repairs);
      expect(ff.parts).toEqual(state.parts);
      expect(ff.phone.messages.map((m) => m.kind)).toEqual(state.phone.messages.map((m) => m.kind));
      if (n < steps.length) {
        state = playStep(steps[n]!, state);
        for (const a of steps[n]!.settle?.(state) ?? []) state = demoReducer(state, a);
      }
    }
  });
});

describe("extras", () => {
  it.each(SHOP_TYPE_IDS)("%s: every extra completes through its own taps", (shopType) => {
    const extras = getExtraStories(shopType);
    expect(extras.map((e) => e.id)).toEqual(
      shopType === "phone_tablet" ? ["order-part", "tech-view", "quick-sale"] : ["order-part", "tech-view"],
    );
    let state = fastForward(shopType, 5);
    for (const extra of extras) {
      state = runSetup(state, extra.setup?.(state));
      expect(stepDone(extra, state)).toBe(false);
      state = playStep(extra, state);
      expect(stepDone(extra, state)).toBe(true);
    }
  });

  it("receiving the waiting part restocks and resumes the waiting repair", () => {
    const extra = getExtraStories("phone_tablet").find((e) => e.id === "order-part")!;
    const start = fastForward("phone_tablet", 5);
    const end = playStep(extra, runSetup(start, extra.setup?.(start)));
    // 5 received, 1 used by the resumed repair.
    expect(getPart(end, "port")?.qty).toBe(4);
    expect(end.repairs.find((r) => r.number === 1049)?.status).toBe("In Progress");
    expect(end.resumeOffer).toBeNull();
  });

  it("can replay every extra, including after free play moved the waiting repair on", () => {
    const extras = getExtraStories("phone_tablet");
    let state = fastForward("phone_tablet", 5);
    // Free play: the waiting repair gets its part and moves on before the extra is ever opened.
    state = demoReducer(state, { type: "orderPart", partId: "port", qty: 2 });
    state = demoReducer(state, { type: "receivePart", partId: "port" });
    state = demoReducer(state, { type: "resumeRepair", repairId: "seed-1049" });
    for (let round = 0; round < 2; round += 1) {
      for (const extra of extras) {
        state = runSetup(state, extra.setup?.(state));
        expect(stepDone(extra, state)).toBe(false);
        state = playStep(extra, state);
        expect(stepDone(extra, state)).toBe(true);
      }
    }
    expect(state.sales).toHaveLength(2);
  });

  it("extras start from a clear screen even if a sheet or the phone is open", () => {
    for (const extra of getExtraStories("phone_tablet")) {
      let state = fastForward("phone_tablet", 5);
      state = demoReducer(state, { type: "openIntake" });
      state = demoReducer(state, { type: "phoneShow" });
      state = demoReducer(state, { type: "setRole", role: "tech" });
      state = runSetup(state, extra.setup?.(state));
      expect(state.intake.open).toBe(false);
      expect(state.paymentOpen).toBe(false);
      expect(state.saleCheckout).toBe(false);
      expect(state.phone.open).toBe(false);
      expect(state.role).toBe("owner");
      expect(stepDone(extra, state)).toBe(false);
    }
  });

  it("a rebuilt state never pops an old text notification", () => {
    for (let n = 0; n <= 5; n += 1) {
      expect(fastForward("phone_tablet", n).phone.banner).toBeNull();
    }
  });
});

describe("reducer safety for free explore", () => {
  it("never throws or corrupts state under random action sequences", () => {
    const pool = (s: DemoState): DemoAction[] => {
      const anyRepair = s.repairs[Math.floor(rand() * Math.max(1, s.repairs.length))]?.id ?? "nope";
      const anyPart = s.parts[Math.floor(rand() * Math.max(1, s.parts.length))]?.id ?? "nope";
      return [
        { type: "navigate", view: "counter" },
        { type: "navigate", view: "repairs" },
        { type: "navigate", view: "stock" },
        { type: "navigate", view: "sales" },
        { type: "openRepair", repairId: anyRepair },
        { type: "openIntake" },
        { type: "closeIntake" },
        { type: "pickDevice", deviceId: "iphone15" },
        { type: "pickProblem", problemId: "battery" },
        { type: "checkIn" },
        { type: "sendQuote", repairId: anyRepair },
        { type: "phoneOpenQuote" },
        { type: "phoneApprove" },
        { type: "phoneBack" },
        { type: "phoneConfirm" },
        { type: "phoneShow" },
        { type: "phoneClose" },
        { type: "startRepair", repairId: anyRepair },
        { type: "markReady", repairId: anyRepair },
        { type: "resumeRepair", repairId: anyRepair },
        { type: "openPayment", repairId: anyRepair },
        { type: "pay", repairId: anyRepair, method: "cash" },
        { type: "handOver", repairId: anyRepair },
        { type: "orderPart", partId: anyPart, qty: 3 },
        { type: "receivePart", partId: anyPart },
        { type: "setRole", role: rand() > 0.5 ? "tech" : "owner" },
        { type: "addToCart", itemId: "case" },
        { type: "removeFromCart", itemId: "case" },
        { type: "openSaleCheckout" },
        { type: "chargeSale", method: "card" },
        { type: "setRepairsFilter", filter: "ready" },
        { type: "beginExtra", id: "quick-sale" },
      ];
    };

    let seed = 42;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    for (let run = 0; run < 30; run += 1) {
      let state = createDemoState(SHOP_TYPE_IDS[run % SHOP_TYPE_IDS.length]!);
      for (let i = 0; i < 200; i += 1) {
        const options = pool(state);
        state = demoReducer(state, options[Math.floor(rand() * options.length)]!);
        for (const part of state.parts) expect(part.qty).toBeGreaterThanOrEqual(0);
        for (const repair of state.repairs) {
          if (repair.paid) expect(["Ready for Pickup", "Resolved"]).toContain(repair.status);
        }
        if (state.role === "tech") {
          expect(state.view).not.toBe("sales");
          expect(state.paymentOpen).toBe(false);
        }
        expect(new Set(state.repairs.map((r) => r.id)).size).toBe(state.repairs.length);
      }
    }
  });

  it("before a shop is picked, every action except pickShop is a no-op", () => {
    const blank = createDemoState(null);
    expect(blank.view).toBe("welcome");
    expect(demoReducer(blank, { type: "openIntake" })).toBe(blank);
    expect(demoReducer(blank, { type: "navigate", view: "stock" })).toBe(blank);
    expect(demoReducer(blank, { type: "pickShop", shopType: "tv_electronics" }).view).toBe("counter");
  });
});

/* ------------------------------------------------------------------ */
/* Rendered UI: every tap the guide asks for is really on screen       */
/* ------------------------------------------------------------------ */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { MockApp } from "@/components/demo/mock-app/app-shell";
import { CustomerPhoneScreen } from "@/components/demo/customer-phone";
import { GuideBar, GuideRail } from "@/components/demo/story-guide";

function renderDevice(state: DemoState, device: "ipad" | "phone"): string {
  const noop = () => {};
  if (device === "phone") {
    return renderToStaticMarkup(
      createElement(CustomerPhoneScreen, { state, preset: getStoryPreset(state.shopType!), dispatch: noop }),
    );
  }
  return renderToStaticMarkup(createElement(MockApp, { state, dispatch: noop }));
}

describe("rendered demo", () => {
  it.each(SHOP_TYPE_IDS)("%s: every core and extra tap's target is rendered when it is due", (shopType) => {
    let state = createDemoState(shopType);
    const check = (step: { beats: readonly { coach: string; device: "ipad" | "phone"; label: string; hint: string; action: (s: DemoState) => DemoAction | null; done: (s: DemoState) => boolean }[] }) => {
      for (const beat of step.beats) {
        if (beat.done(state)) continue;
        const html = renderDevice(state, beat.device);
        expect(html, `${shopType}: ${beat.coach}`).toContain(`data-coach="${beat.coach}"`);
        // The words the guide tells you to tap are the words on the button.
        expect(html, `${shopType}: label "${beat.label}"`).toContain(
          beat.label.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;"),
        );
        state = demoReducer(state, beat.action(state)!);
      }
    };
    for (const step of getCoreSteps(shopType)) {
      check(step);
      for (const a of step.settle?.(state) ?? []) state = demoReducer(state, a);
    }
    for (const extra of getExtraStories(shopType)) {
      state = runSetup(state, extra.setup?.(state));
      check(extra);
    }
  });

  it("technician view shows no prices and no payment button", () => {
    let state = fastForward("phone_tablet", 4); // ready for pickup, unpaid
    state = demoReducer(state, { type: "setRole", role: "tech" });
    const html = renderDevice(state, "ipad");
    expect(html).not.toMatch(/\$\d/);
    expect(html).not.toContain("Take payment");
    expect(html).not.toContain('data-coach="nav-sales"');
    expect(html).toContain("Prices are hidden for technicians");
  });

  it("guide shows the exact tap in bold and the mobile bar starts collapsed", () => {
    const steps = getCoreSteps("phone_tablet");
    const state = fastForward("phone_tablet", 1);
    const props = {
      mode: "story" as const,
      shopName: "Apex",
      steps,
      stepIndex: 1,
      activeStep: steps[1]!,
      beat: steps[1]!.beats[0]!,
      beatIndex: 0,
      justDone: false,
      completed: [steps[0]!.id],
      extras: [],
      completedExtras: [],
      autoplay: false,
      stuck: false,
      nudgeKey: 0,
      salesLabel: "Sales",
      stockLabel: "Stock",
      onJump: () => {},
      onBack: () => {},
      onDoItForMe: () => {},
      onStopAuto: () => {},
      onStartExtra: () => {},
      onSkip: () => {},
      onRestart: () => {},
      onResumeTour: () => {},
      onCta: () => {},
    };
    expect(stepDone(steps[1]!, state)).toBe(false);
    const rail = renderToStaticMarkup(createElement(GuideRail, props));
    expect(rail).toContain("Do this");
    expect(rail).toContain('<strong class="font-extrabold" style="color:var(--lp-ink)">Text quote to Jordan</strong>');
    expect(rail).toContain("Do it for me");
    expect(rail).toContain("How the real app does it");
    const bar = renderToStaticMarkup(createElement(GuideBar, props));
    expect(bar).toContain('data-mobile-expanded="false"');
  });
});
