"use client";

import "@/components/landing-home/landing.css";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Compass,
  Cpu,
  Laptop,
  Moon,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  Tv,
} from "lucide-react";
import { toast } from "sonner";

import { manrope } from "@/components/landing/fonts";
import { HomeBrandLogo } from "@/components/landing-home/brand-logo";
import type { PreviewTheme } from "@/components/landing-home/data";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  addSandboxPosItem,
  advanceSandboxTicket,
  approveSandboxQuote,
  checkoutSandboxPosCart,
  createInitialSandboxState,
  createSandboxTicket,
  decrementSandboxPosItem,
  formatCents,
  getGuideStepsForShopType,
  markSandboxTicketPaid,
  adjustSandboxPartQty,
  type DemoGuideStep,
  type DemoRolePreview,
  type DemoSandboxState,
  type DemoTicketStatus,
  type DemoViewId,
} from "@/lib/demo-sandbox-data";
import {
  enterDemoShopType,
  getShopTypePreset,
  isShopTypeId,
  SHOP_TYPE_LIST,
  type ShopTypeId,
} from "@/lib/shop-profile-ui";
import { DemoGuidePanel } from "./demo-guide-panel";
import { DemoIpadSandbox } from "./demo-ipad-sandbox";

const STORAGE_KEY = "rh-landing-theme";
const THEME_EVENT = "rh-landing-theme-change";

let fallbackTheme: PreviewTheme = "light";

function normalizeStoredTheme(value: string | null): PreviewTheme | null {
  if (value === "light" || value === "paper") return "light";
  if (value === "dark" || value === "slate" || value === "midnight") return "dark";
  return null;
}

function getClientThemeSnapshot(): PreviewTheme {
  try {
    const saved = normalizeStoredTheme(window.localStorage.getItem(STORAGE_KEY));
    if (saved) {
      fallbackTheme = saved;
      return saved;
    }
  } catch {
    // Ignore restricted storage contexts.
  }
  return fallbackTheme;
}

function getServerThemeSnapshot(): PreviewTheme {
  return "light";
}

function subscribeTheme(onStoreChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) onStoreChange();
  };
  const onCustom = () => onStoreChange();
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, onCustom);
  };
}

function writePreviewTheme(next: PreviewTheme) {
  fallbackTheme = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

function TypeIcon({
  id,
  className = "h-6 w-6",
}: {
  id: ShopTypeId;
  className?: string;
}) {
  switch (id) {
    case "phone_tablet":
      return <Smartphone className={className} aria-hidden="true" />;
    case "computer_laptop":
      return <Laptop className={className} aria-hidden="true" />;
    case "console_microsoldering":
      return <Cpu className={className} aria-hidden="true" />;
    case "tv_electronics":
      return <Tv className={className} aria-hidden="true" />;
  }
}

export function DemoPickerClient({
  initialShopType,
}: {
  initialShopType?: string;
}) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getClientThemeSnapshot,
    getServerThemeSnapshot,
  );
  const isDark = theme === "dark";

  const parsedInitial = isShopTypeId(initialShopType) ? initialShopType : null;

  // Phase A: Picker (`activeShopType === null`) -> Phase B: Interactive iPad Sandbox
  const [activeShopType, setActiveShopType] = useState<ShopTypeId | null>(
    parsedInitial,
  );
  const [sandbox, setSandbox] = useState<DemoSandboxState>(() =>
    createInitialSandboxState(parsedInitial ?? "phone_tablet"),
  );
  const [activeView, setActiveView] = useState<DemoViewId>("counter");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    () => createInitialSandboxState(parsedInitial ?? "phone_tablet").tickets[0]?.id ?? null,
  );
  const [ticketFilter, setTicketFilter] = useState<"ALL" | DemoTicketStatus>("ALL");
  const [newRepairOpen, setNewRepairOpen] = useState(false);
  const [rolePreview, setRolePreview] = useState<DemoRolePreview>("OWNER");
  const [resetCounter, setResetCounter] = useState(0);

  // 5-step Guided Walkthrough state
  const [guideOpen, setGuideOpen] = useState(true);
  const [guideStepIndex, setGuideStepIndex] = useState(0);
  const [highlightPulse, setHighlightPulse] = useState(false);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevColorScheme = html.style.colorScheme;
    const prevDataTheme = html.dataset.theme;
    const prevBodyBg = body.style.backgroundColor;

    html.style.colorScheme = theme;
    html.dataset.theme = theme;
    body.style.backgroundColor = theme === "dark" ? "#0b1120" : "#ffffff";

    return () => {
      html.style.colorScheme = prevColorScheme;
      if (prevDataTheme === undefined) {
        delete html.dataset.theme;
      } else {
        html.dataset.theme = prevDataTheme;
      }
      body.style.backgroundColor = prevBodyBg;
    };
  }, [theme]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const triggerHighlight = () => {
    setHighlightPulse(true);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setHighlightPulse(false);
    }, 850);
  };

  const launchSandboxForType = (
    shopType: ShopTypeId,
    options?: { toastOnSwitch?: boolean; keepGuideState?: boolean },
  ) => {
    // Browser-only demo profile persistence — zero DB writes, zero server calls.
    enterDemoShopType(shopType);
    const fresh = createInitialSandboxState(shopType);
    setActiveShopType(shopType);
    setSandbox(fresh);
    setActiveView("counter");
    setSelectedTicketId(fresh.tickets[0]?.id ?? null);
    setTicketFilter("ALL");
    setNewRepairOpen(false);
    setRolePreview("OWNER");
    setResetCounter((c) => c + 1);
    if (!options?.keepGuideState) {
      setGuideOpen(true);
      setGuideStepIndex(0);
    }
    if (options?.toastOnSwitch) {
      const preset = getShopTypePreset(shopType);
      toast.success(`Switched demo to ${preset.name}`, {
        id: "demo-sandbox-toast",
        position: "bottom-right",
      });
    }
  };

  const handleResetDemo = () => {
    if (!activeShopType) return;
    const fresh = createInitialSandboxState(activeShopType);
    setSandbox(fresh);
    setActiveView("counter");
    setSelectedTicketId(fresh.tickets[0]?.id ?? null);
    setTicketFilter("ALL");
    setNewRepairOpen(false);
    setRolePreview("OWNER");
    setResetCounter((c) => c + 1);
    toast.success("Demo reset to fresh sample data", {
      id: "demo-sandbox-toast",
      position: "bottom-right",
    });
  };

  const handleShowMe = (step: DemoGuideStep) => {
    triggerHighlight();
    if (step.openNewRepair) {
      setActiveView("tickets");
      setTicketFilter("ALL");
      setNewRepairOpen(true);
      return;
    }
    setNewRepairOpen(false);
    if (step.targetView === "quotes_pos" && rolePreview === "TECH") {
      setRolePreview("OWNER");
    }
    if (step.selectFirstTicket && sandbox.tickets[0]) {
      setTicketFilter("ALL");
      setSelectedTicketId(sandbox.tickets[0].id);
    }
    setActiveView(step.targetView);
  };

  const handleCreateTicket = (input: {
    customerName: string;
    customerPhone: string;
    device: string;
    issue: string;
    priceDollars: string;
  }) => {
    const { state: next, created } = createSandboxTicket(sandbox, input);
    setSandbox(next);
    setNewRepairOpen(false);
    setTicketFilter("ALL");
    setSelectedTicketId(created.id);
    setActiveView("tickets");
    toast.success(`Checked in #${created.number} (sandbox only — not saved to DB)`, {
      id: "demo-sandbox-toast",
      position: "bottom-right",
    });
  };

  const handleAdvanceTicket = (
    ticketId: string,
    explicitStatus?: DemoTicketStatus,
  ) => {
    const target = sandbox.tickets.find((t) => t.id === ticketId);
    const next = advanceSandboxTicket(sandbox, ticketId, explicitStatus);
    const updated = next.tickets.find((t) => t.id === ticketId);
    setSandbox(next);
    if (target && updated) {
      toast.success(`#${target.number} moved to ${updated.status}`, {
        id: "demo-sandbox-toast",
        position: "bottom-right",
      });
    }
  };

  const handleApproveQuote = (ticketId: string) => {
    const target = sandbox.tickets.find((t) => t.id === ticketId);
    setSandbox((prev) => approveSandboxQuote(prev, ticketId));
    if (target) {
      toast.success(`Quote approved for #${target.number}`, {
        id: "demo-sandbox-toast",
        position: "bottom-right",
      });
    }
  };

  const handleMarkPaid = (ticketId: string) => {
    const target = sandbox.tickets.find((t) => t.id === ticketId);
    setSandbox((prev) => markSandboxTicketPaid(prev, ticketId));
    if (target) {
      toast.success(
        `Collected ${formatCents(target.priceCents)} for #${target.number} (sandbox)`,
        { id: "demo-sandbox-toast", position: "bottom-right" },
      );
    }
  };

  const handleAdjustPartQty = (partId: string, delta: number) => {
    setSandbox((prev) => adjustSandboxPartQty(prev, partId, delta));
    toast.success(delta > 0 ? `Restocked +${delta} units` : "Used 1 part from stock", {
      id: "demo-sandbox-toast",
      position: "bottom-right",
    });
  };

  const handleCheckoutPos = () => {
    const { state: next, totalCents, itemCount } = checkoutSandboxPosCart(sandbox);
    if (itemCount === 0) return;
    setSandbox(next);
    toast.success(
      `POS sale complete · ${formatCents(totalCents)} (${itemCount} ${itemCount === 1 ? "item" : "items"})`,
      { id: "demo-sandbox-toast", position: "bottom-right" },
    );
  };

  // =========================================================================
  // PHASE A: 4-Card Shop Type Picker
  // =========================================================================
  if (!activeShopType) {
    return (
      <div
        className={`${manrope.className} ${manrope.variable} lp-root min-h-screen w-full`}
        data-lp-theme={theme}
        data-demo-phase="picker"
      >
        <header className="lp-navbar" data-scrolled="true">
          <div className="lp-container flex h-[68px] items-center justify-between gap-4">
            <Link
              href="/"
              aria-label="Repairs helper home"
              className="shrink-0 rounded-lg py-1"
            >
              <HomeBrandLogo priority />
            </Link>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => writePreviewTheme(isDark ? "light" : "dark")}
                aria-label={
                  isDark ? "Switch to Light theme" : "Switch to Dark theme"
                }
                aria-pressed={isDark}
                className="lp-theme-icon-btn inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[11px] border"
              >
                {isDark ? (
                  <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
                ) : (
                  <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
                )}
              </button>

              <Link
                href="/"
                className="lp-nav-signin hidden items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[14.5px] font-semibold sm:inline-flex"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to home
              </Link>

              <Link
                href="/signup"
                className="lp-btn-primary !min-h-[42px] !px-4 !text-[14.5px]"
              >
                Start free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </header>

        <main className="lp-hero-bg pb-20 pt-10 sm:pb-28 sm:pt-14">
          <div className="lp-container">
            <div className="mb-5 flex justify-center sm:hidden">
              <Link
                href="/"
                className="lp-nav-signin inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[14px] font-semibold"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to home
              </Link>
            </div>

            <div className="mx-auto max-w-[700px] text-center">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[13px] font-semibold"
                style={{
                  backgroundColor: "var(--lp-brand-badge-bg)",
                  borderColor: "var(--lp-brand-badge-border)",
                  color: "var(--lp-accent-ink)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Interactive iPad sandbox · No signup or database writes
              </span>

              <h1
                className="mt-5 font-extrabold tracking-[-0.036em]"
                style={{
                  fontSize: "clamp(2rem, 4.4vw, 3.2rem)",
                  lineHeight: 1.08,
                  color: "var(--lp-ink)",
                }}
              >
                Which kind of repair shop do you run?
              </h1>

              <p
                className="mx-auto mt-4 max-w-[580px] text-[16.5px] leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Pick your shop type to launch an interactive iPad counter sandbox
                with a 5-step guided tour. Switch between all four setups anytime.
              </p>
            </div>

            <div className="mx-auto mt-10 grid max-w-[980px] grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              {SHOP_TYPE_LIST.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-demo-pick-shop={preset.id}
                  onClick={() => launchSandboxForType(preset.id)}
                  className="lp-card lp-card-hover group flex cursor-pointer flex-col justify-between p-6 text-left"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <span
                        className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border"
                        style={{
                          backgroundColor: "var(--lp-accent-soft)",
                          borderColor: "var(--lp-brand-badge-border)",
                          color: "var(--lp-accent-ink)",
                        }}
                      >
                        <TypeIcon id={preset.id} />
                      </span>

                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold"
                        style={{
                          backgroundColor: "var(--lp-surface)",
                          color: "var(--lp-muted)",
                        }}
                      >
                        Launch sandbox
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>

                    <span
                      className="mt-5 block text-[19px] font-bold tracking-[-0.02em]"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      {preset.name}
                    </span>

                    <span
                      className="mt-2 block text-[14.5px] leading-[1.55]"
                      style={{ color: "var(--lp-muted)" }}
                    >
                      {preset.summary}
                    </span>
                  </div>

                  <div
                    className="mt-5 flex flex-wrap gap-1.5 border-t pt-4"
                    style={{ borderColor: "var(--lp-border)" }}
                  >
                    {preset.highlights.map((chip) => (
                      <span
                        key={chip}
                        className="inline-flex items-center rounded-md px-2.5 py-1 text-[12px] font-semibold"
                        style={{
                          backgroundColor: "var(--lp-surface)",
                          color: "var(--lp-muted)",
                        }}
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>

            <p
              className="mt-8 text-center text-[13.5px]"
              style={{ color: "var(--lp-faint)" }}
            >
              100% browser-only sandbox — click, check in test repairs, approve quotes,
              or take sample payments with zero database writes.
            </p>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // PHASE B: Interactive iPad Sandbox + 5-Step Guided Walkthrough
  // =========================================================================
  const activePreset = getShopTypePreset(activeShopType);
  const guideSteps = getGuideStepsForShopType(activeShopType);

  return (
    <div
      className={`${manrope.className} ${manrope.variable} lp-root flex min-h-screen w-full flex-col`}
      data-lp-theme={theme}
      data-demo-phase="sandbox"
    >
      {/* Top Sandbox Controls Bar — tight, calm, single-row on desktop */}
      <header
        data-demo-sandbox-bar="true"
        className="sticky top-0 z-30 shrink-0 border-b backdrop-blur-md"
        style={{
          backgroundColor: "var(--lp-nav-bg)",
          borderColor: "var(--lp-border)",
        }}
      >
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-3 py-2 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
          {/* Top/Left row: Repairs helper logo + active shop badge (+ Start free on mobile) */}
          <div className="flex min-w-0 items-center justify-between gap-2 lg:justify-start lg:gap-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link
                href="/"
                aria-label="Repairs helper home"
                className="shrink-0 rounded-lg py-0.5"
              >
                <HomeBrandLogo priority />
              </Link>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px sm:inline-block"
                style={{ backgroundColor: "var(--lp-border-strong)" }}
              />

              <span
                data-demo-active-badge="true"
                className="hidden min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] font-bold sm:inline-flex"
                style={{
                  backgroundColor: "var(--lp-brand-badge-bg)",
                  borderColor: "var(--lp-brand-badge-border)",
                  color: "var(--lp-accent-ink)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Live Demo · {activePreset.name}</span>
              </span>
            </div>

            <div className="shrink-0 lg:hidden">
              <Link
                href="/signup"
                className="lp-btn-primary !min-h-[34px] !rounded-[10px] !px-3 !text-[12.5px]"
              >
                Start free
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Center / Right: Switch shop type, Reset demo, Reopen guide, Theme, Start free */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-demo-switch-type="true"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[13px] font-semibold transition-colors sm:px-3"
                  style={{
                    backgroundColor: "var(--lp-card)",
                    borderColor: "var(--lp-border-strong)",
                    color: "var(--lp-ink)",
                  }}
                >
                  <TypeIcon
                    id={activePreset.id}
                    className="h-3.5 w-3.5 shrink-0"
                  />
                  <span>Switch shop type</span>
                  <ChevronDown
                    className="h-3.5 w-3.5 opacity-70"
                    aria-hidden="true"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel className="text-[12px] font-semibold text-muted-foreground">
                  Switch live sandbox shop type
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {SHOP_TYPE_LIST.map((item) => {
                  const active = item.id === activePreset.id;
                  return (
                    <DropdownMenuItem
                      key={item.id}
                      onSelect={() =>
                        launchSandboxForType(item.id, {
                          toastOnSwitch: true,
                          keepGuideState: true,
                        })
                      }
                      className="flex items-start gap-2.5 py-2.5"
                    >
                      <TypeIcon
                        id={item.id}
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft-foreground"
                      />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[13.5px] font-semibold text-foreground">
                          {item.name}
                        </span>
                        <span className="line-clamp-1 text-[12px] text-muted-foreground">
                          {item.highlights.join(" · ")}
                        </span>
                      </span>
                      {active ? (
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft-foreground"
                          aria-hidden="true"
                        />
                      ) : null}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              onClick={handleResetDemo}
              data-demo-reset="true"
              aria-label="Reset demo"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[13px] font-semibold transition-colors"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
                color: "var(--lp-muted)",
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset demo</span>
            </button>

            {!guideOpen ? (
              <button
                type="button"
                onClick={() => {
                  if (guideStepIndex >= guideSteps.length - 1) {
                    setGuideStepIndex(0);
                  }
                  setGuideOpen(true);
                }}
                data-demo-reopen-guide="true"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[13px] font-bold transition-colors sm:px-3"
                style={{
                  backgroundColor: "var(--lp-accent-soft)",
                  borderColor: "var(--lp-brand-badge-border)",
                  color: "var(--lp-accent-ink)",
                }}
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Guide</span>
                <span className="hidden sm:inline">Reopen guide</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => writePreviewTheme(isDark ? "light" : "dark")}
              aria-label={
                isDark ? "Switch to Light theme" : "Switch to Dark theme"
              }
              aria-pressed={isDark}
              className="lp-theme-icon-btn inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div className="hidden lg:block">
              <Link
                href="/signup"
                className="lp-btn-primary !min-h-[36px] !rounded-[10px] !px-3.5 !text-[13px]"
              >
                Start free
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Stage: iPad Frame (~72% when guide open, centered full stage when closed) + Guide Side Panel (~28%) */}
      <main
        className="flex flex-1 flex-col px-3 py-4 pb-24 sm:px-5 sm:py-5 lg:pb-6"
        style={{ backgroundColor: "var(--lp-stage-bg)" }}
      >
        <div
          className={`mx-auto flex w-full flex-1 flex-col gap-5 transition-all duration-300 lg:flex-row lg:items-stretch ${
            guideOpen ? "max-w-[1440px]" : "max-w-[1160px]"
          }`}
        >
          {/* Main iPad Frame Container */}
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <DemoIpadSandbox
              state={sandbox}
              activeView={activeView}
              selectedTicketId={selectedTicketId}
              newRepairOpen={newRepairOpen}
              rolePreview={rolePreview}
              ticketFilter={ticketFilter}
              highlightPulse={highlightPulse}
              resetKey={resetCounter}
              onChangeView={setActiveView}
              onSelectTicket={setSelectedTicketId}
              onSetTicketFilter={setTicketFilter}
              onSetNewRepairOpen={setNewRepairOpen}
              onChangeRolePreview={(role) => {
                setRolePreview(role);
                if (role === "TECH" && activeView === "quotes_pos") {
                  setActiveView("counter");
                }
                toast.success(
                  role === "TECH"
                    ? "Previewing TECH role — prices & money screens hidden"
                    : "Back to Owner view — full counter & billing visible",
                  { id: "demo-sandbox-toast", position: "bottom-right" },
                );
              }}
              onCreateTicket={handleCreateTicket}
              onAdvanceTicket={handleAdvanceTicket}
              onApproveQuote={handleApproveQuote}
              onMarkPaid={handleMarkPaid}
              onAdjustPartQty={handleAdjustPartQty}
              onAddPosItem={(itemId) =>
                setSandbox((prev) => addSandboxPosItem(prev, itemId))
              }
              onDecrementPosItem={(itemId) =>
                setSandbox((prev) => decrementSandboxPosItem(prev, itemId))
              }
              onCheckoutPos={handleCheckoutPos}
            />
          </div>

          {/* 5-Step Guided Walkthrough Side Panel (Desktop right ~28%, Mobile collapsible sheet) */}
          {guideOpen ? (
            <DemoGuidePanel
              steps={guideSteps}
              currentIndex={guideStepIndex}
              shopTypeName={activePreset.shortName}
              rolePreview={rolePreview}
              onSelectStep={(idx) => setGuideStepIndex(idx)}
              onNext={() =>
                setGuideStepIndex((i) => Math.min(guideSteps.length - 1, i + 1))
              }
              onBack={() => setGuideStepIndex((i) => Math.max(0, i - 1))}
              onShowMe={handleShowMe}
              onSkip={() => {
                setGuideOpen(false);
                toast.success(
                  "Free explore unlocked — nothing is saved to a database!",
                  { id: "demo-sandbox-toast", position: "bottom-right" },
                );
              }}
              onToggleRolePreview={() => {
                const nextRole = rolePreview === "TECH" ? "OWNER" : "TECH";
                setRolePreview(nextRole);
                if (nextRole === "TECH" && activeView === "quotes_pos") {
                  setActiveView("counter");
                }
                toast.success(
                  nextRole === "TECH"
                    ? "Previewing TECH role — prices & money screens hidden"
                    : "Back to Owner view",
                  { id: "demo-sandbox-toast", position: "bottom-right" },
                );
              }}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}
