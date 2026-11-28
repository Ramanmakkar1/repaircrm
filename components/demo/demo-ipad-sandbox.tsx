"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  CreditCard,
  FileText,
  Laptop,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Tv,
  Wifi,
  Wrench,
  X,
} from "lucide-react";

import {
  computeDemoMetrics,
  formatCents,
  getSampleIntakeForShopType,
  nextTicketStatus,
  TICKET_STATUS_FLOW,
  type DemoRolePreview,
  type DemoSandboxState,
  type DemoTicket,
  type DemoTicketStatus,
  type DemoViewId,
} from "@/lib/demo-sandbox-data";
import {
  getShopTypePreset,
  type ShopTypeId,
} from "@/lib/shop-profile-ui";

interface DemoIpadSandboxProps {
  state: DemoSandboxState;
  activeView: DemoViewId;
  selectedTicketId: string | null;
  newRepairOpen: boolean;
  rolePreview: DemoRolePreview;
  ticketFilter: "ALL" | DemoTicketStatus;
  highlightPulse: boolean;
  /** Incremented on demo reset to clear local search / low-stock filters. */
  resetKey?: number;
  onChangeView: (view: DemoViewId) => void;
  onSelectTicket: (ticketId: string) => void;
  onSetTicketFilter: (filter: "ALL" | DemoTicketStatus) => void;
  onSetNewRepairOpen: (open: boolean) => void;
  onChangeRolePreview: (role: DemoRolePreview) => void;
  onCreateTicket: (input: {
    customerName: string;
    customerPhone: string;
    device: string;
    issue: string;
    priceDollars: string;
  }) => void;
  onAdvanceTicket: (ticketId: string, explicitStatus?: DemoTicketStatus) => void;
  onApproveQuote: (ticketId: string) => void;
  onMarkPaid: (ticketId: string) => void;
  onAdjustPartQty: (partId: string, delta: number) => void;
  onAddPosItem: (itemId: string) => void;
  onDecrementPosItem: (itemId: string) => void;
  onCheckoutPos: () => void;
}

function ShopTypeGlyph({
  id,
  className,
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

function statusBadgeColors(status: DemoTicketStatus): { bg: string; fg: string } {
  switch (status) {
    case "Checked In":
      return { bg: "var(--lp-blue-bg)", fg: "var(--lp-blue-fg)" };
    case "In Progress":
      return { bg: "var(--lp-amber-bg)", fg: "var(--lp-amber-fg)" };
    case "Waiting for Parts":
      return { bg: "var(--lp-violet-bg)", fg: "var(--lp-violet-fg)" };
    case "Ready for Pickup":
      return { bg: "var(--lp-green-bg)", fg: "var(--lp-green-fg)" };
    case "Picked Up":
      return { bg: "var(--lp-surface)", fg: "var(--lp-muted)" };
  }
}

export function DemoIpadSandbox({
  state,
  activeView,
  selectedTicketId,
  newRepairOpen,
  rolePreview,
  ticketFilter,
  highlightPulse,
  resetKey = 0,
  onChangeView,
  onSelectTicket,
  onSetTicketFilter,
  onSetNewRepairOpen,
  onChangeRolePreview,
  onCreateTicket,
  onAdvanceTicket,
  onApproveQuote,
  onMarkPaid,
  onAdjustPartQty,
  onAddPosItem,
  onDecrementPosItem,
  onCheckoutPos,
}: DemoIpadSandboxProps) {
  const preset = getShopTypePreset(state.shopType);
  const metrics = React.useMemo(() => computeDemoMetrics(state), [state]);
  const canSeeMoney = rolePreview !== "TECH";
  const isPhonePosShop = state.shopType === "phone_tablet";

  const filterScopeKey = `${state.shopType}:${resetKey}`;
  const [filterState, setFilterState] = React.useState<{
    scopeKey: string;
    search: string;
    lowStockOnly: boolean;
  }>({ scopeKey: filterScopeKey, search: "", lowStockOnly: false });

  const search =
    filterState.scopeKey === filterScopeKey ? filterState.search : "";
  const lowStockOnly =
    filterState.scopeKey === filterScopeKey ? filterState.lowStockOnly : false;

  const setSearch = (nextSearch: string) => {
    setFilterState((prev) => ({
      scopeKey: filterScopeKey,
      search: nextSearch,
      lowStockOnly: prev.scopeKey === filterScopeKey ? prev.lowStockOnly : false,
    }));
  };

  const setLowStockOnly = (nextLowStockOnly: boolean) => {
    setFilterState((prev) => ({
      scopeKey: filterScopeKey,
      search: prev.scopeKey === filterScopeKey ? prev.search : "",
      lowStockOnly: nextLowStockOnly,
    }));
  };

  const query = search.trim().toLowerCase();

  const matchingTickets = React.useMemo(() => {
    if (!query) return state.tickets;
    return state.tickets.filter(
      (t) =>
        t.number.toLowerCase().includes(query) ||
        t.device.toLowerCase().includes(query) ||
        t.issue.toLowerCase().includes(query) ||
        t.customerName.toLowerCase().includes(query),
    );
  }, [state.tickets, query]);

  const filteredTickets = React.useMemo(() => {
    return matchingTickets.filter(
      (t) => ticketFilter === "ALL" || t.status === ticketFilter,
    );
  }, [matchingTickets, ticketFilter]);

  const activeTicket: DemoTicket | null =
    state.tickets.find((t) => t.id === selectedTicketId) ??
    filteredTickets[0] ??
    state.tickets[0] ??
    null;

  const filteredParts = React.useMemo(() => {
    return state.parts.filter((p) => {
      if (lowStockOnly && p.qty > p.minQty) return false;
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });
  }, [state.parts, lowStockOnly, query]);

  const navItems: {
    id: DemoViewId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeAlert?: boolean;
  }[] = [
    {
      id: "counter",
      label: "Counter",
      icon: <Store className="h-[18px] w-[18px]" aria-hidden="true" />,
    },
    {
      id: "tickets",
      label:
        state.shopType === "computer_laptop" ||
        state.shopType === "console_microsoldering"
          ? "Bench"
          : "Repairs",
      icon: <Wrench className="h-[18px] w-[18px]" aria-hidden="true" />,
      badge: metrics.open,
    },
    ...(canSeeMoney
      ? [
          {
            id: "quotes_pos" as const,
            label: isPhonePosShop ? "POS" : "Quotes",
            icon: isPhonePosShop ? (
              <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <FileText className="h-[18px] w-[18px]" aria-hidden="true" />
            ),
            badge: metrics.pendingQuotes > 0 ? metrics.pendingQuotes : undefined,
          },
        ]
      : []),
    {
      id: "stock",
      label:
        state.shopType === "console_microsoldering" ? "Parts" : "Stock",
      icon: <Package className="h-[18px] w-[18px]" aria-hidden="true" />,
      badge: metrics.low > 0 ? metrics.low : undefined,
      badgeAlert: metrics.low > 0,
    },
    {
      id: "portal",
      label: "Portal",
      icon: <Smartphone className="h-[18px] w-[18px]" aria-hidden="true" />,
    },
  ];

  // Counter status pills matching the shop type preset
  const statusPills = React.useMemo(() => {
    return preset.statusPills
      .filter((pill) => !(pill.money && !canSeeMoney))
      .map((pill) => {
        const value =
          pill.metric === "open"
            ? metrics.open
            : pill.metric === "ready"
              ? metrics.ready
              : pill.metric === "inProgress"
                ? metrics.inProgress
                : pill.metric === "waitingParts"
                  ? metrics.waitingParts
                  : pill.metric === "low"
                    ? metrics.low
                    : pill.metric === "pendingEstimates"
                      ? metrics.pendingQuotes
                      : pill.metric === "warranty"
                        ? metrics.warranty
                        : pill.metric === "booked"
                          ? metrics.booked
                          : pill.metric === "enquiries"
                            ? metrics.enquiries
                            : metrics.unpaid;
        return { ...pill, value };
      });
  }, [preset.statusPills, canSeeMoney, metrics]);

  const handleCardDestination = (href: string) => {
    if (href.startsWith("/tickets?status=Ready")) {
      onSetTicketFilter("Ready for Pickup");
      onChangeView("tickets");
      return;
    }
    if (href.startsWith("/tickets?status=Waiting")) {
      onSetTicketFilter("Waiting for Parts");
      onChangeView("tickets");
      return;
    }
    if (href.startsWith("/tickets?status=In")) {
      onSetTicketFilter("In Progress");
      onChangeView("tickets");
      return;
    }
    if (
      href.startsWith("/tickets") ||
      href.startsWith("/appointments") ||
      href.startsWith("/leads") ||
      href.startsWith("/customers")
    ) {
      onSetTicketFilter("ALL");
      onChangeView("tickets");
      return;
    }
    if (
      href.startsWith("/pos") ||
      href.startsWith("/estimates") ||
      href.startsWith("/invoices")
    ) {
      if (canSeeMoney) onChangeView("quotes_pos");
      return;
    }
    if (href.startsWith("/inventory")) {
      setLowStockOnly(href.includes("filter=low"));
      onChangeView("stock");
      return;
    }
    onChangeView("portal");
  };

  const posSubtotal = state.posCart.reduce(
    (sum, line) => sum + line.priceCents * line.qty,
    0,
  );

  return (
    <div
      data-ipad-frame="true"
      className="relative mx-auto w-full transition-[max-width] duration-300"
    >
      {/* Realistic iPad Hardware Frame */}
      <div
        className="relative rounded-[28px] border-[6px] p-1.5 sm:rounded-[34px] sm:border-[9px] sm:p-2"
        style={{
          backgroundColor: "var(--lp-bezel)",
          borderColor: "var(--lp-bezel-border)",
          boxShadow: highlightPulse
            ? "0 0 0 3px var(--lp-accent), var(--lp-shadow-tablet)"
            : "var(--lp-shadow-tablet)",
        }}
      >
        {/* Subtle top camera lens on landscape bezel */}
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto mb-1 hidden h-1.5 w-1.5 rounded-full bg-slate-600/70 sm:block"
        />

        {/* Inner iPad Glass Screen */}
        <div
          className="relative flex h-[640px] flex-col overflow-hidden rounded-[20px] border sm:h-[670px] lg:h-[calc(100vh-140px)] lg:min-h-[600px] lg:max-h-[780px] sm:rounded-[22px]"
          style={{
            backgroundColor: "var(--lp-bg)",
            borderColor: "var(--lp-border)",
          }}
        >
          {/* iPadOS Status Bar */}
          <div
            className="flex h-7 shrink-0 items-center justify-between border-b px-4 text-[11px] font-semibold select-none"
            style={{
              backgroundColor: "var(--lp-surface)",
              borderColor: "var(--lp-border)",
              color: "var(--lp-muted)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="lp-nums font-bold" style={{ color: "var(--lp-ink)" }}>
                9:41
              </span>
              <span className="hidden sm:inline" style={{ color: "var(--lp-faint)" }}>
                Repairs helper iPadOS
              </span>
            </div>

            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
              style={{
                backgroundColor: "var(--lp-accent-soft)",
                color: "var(--lp-accent-ink)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--lp-accent)" }}
                aria-hidden="true"
              />
              Interactive sandbox · Local only
            </span>

            <div className="flex items-center gap-2">
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="inline-flex items-center gap-1 lp-nums">
                100%
                <BatteryCharging className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </div>

          {/* App Shell Inside the iPad */}
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* Slim Left App Rail (desktop/tablet inside iPad) */}
            <nav
              aria-label="Sandbox app sections"
              className="hidden w-[78px] shrink-0 flex-col gap-1 border-r px-1.5 py-2.5 sm:flex"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
              }}
            >
              {navItems.map((item) => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeView(item.id)}
                    aria-current={active ? "page" : undefined}
                    data-ipad-nav={item.id}
                    className="relative flex h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[11px] font-bold transition-colors"
                    style={{
                      backgroundColor: active ? "var(--lp-accent)" : "transparent",
                      color: active ? "var(--lp-accent-fg)" : "var(--lp-muted)",
                    }}
                  >
                    <span className="relative">
                      {item.icon}
                      {item.badge !== undefined && item.badge > 0 ? (
                        <span
                          className="lp-nums absolute -right-3 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold leading-none"
                          style={{
                            backgroundColor: item.badgeAlert
                              ? "var(--lp-red-fg)"
                              : active
                                ? "var(--lp-accent-fg)"
                                : "var(--lp-accent)",
                            color: item.badgeAlert
                              ? "#ffffff"
                              : active
                                ? "var(--lp-accent)"
                                : "var(--lp-accent-fg)",
                          }}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </span>
                    <span className="max-w-full truncate leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Main iPad Content Column */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              {/* Compact iPad App Header */}
              <div
                className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5 sm:px-4"
                style={{
                  backgroundColor: "var(--lp-card)",
                  borderColor: "var(--lp-border)",
                }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                    style={{
                      backgroundColor: "var(--lp-accent-soft)",
                      borderColor: "var(--lp-brand-badge-border)",
                      color: "var(--lp-accent-ink)",
                    }}
                  >
                    <ShopTypeGlyph id={state.shopType} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className="truncate text-[13.5px] font-bold leading-tight"
                      style={{ color: "var(--lp-ink)" }}
                      data-ipad-shop-name="true"
                    >
                      {preset.demoShopName}
                    </div>
                    <div
                      className="truncate text-[11px] font-medium"
                      style={{ color: "var(--lp-faint)" }}
                    >
                      {preset.shortName} · Easy Mode
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  {/* Search input */}
                  <div className="relative hidden md:block">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                      style={{ color: "var(--lp-faint)" }}
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search tickets, parts…"
                      aria-label="Search sandbox tickets and parts"
                      className="lp-input h-8 w-40 rounded-lg border pl-8 pr-2.5 text-[12px] lg:w-44"
                      style={{
                        backgroundColor: "var(--lp-surface)",
                        borderColor: "var(--lp-border)",
                        color: "var(--lp-ink)",
                      }}
                    />
                  </div>

                  {/* Owner / TECH role preview toggle */}
                  <div
                    role="group"
                    aria-label="Role view preview"
                    className="inline-flex rounded-lg border p-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--lp-surface)",
                      borderColor: "var(--lp-border)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onChangeRolePreview("OWNER")}
                      className="cursor-pointer rounded-md px-2 py-1 transition-colors"
                      style={{
                        backgroundColor:
                          rolePreview === "OWNER" ? "var(--lp-card)" : "transparent",
                        color:
                          rolePreview === "OWNER" ? "var(--lp-ink)" : "var(--lp-faint)",
                      }}
                    >
                      Owner
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeRolePreview("TECH")}
                      className="cursor-pointer rounded-md px-2 py-1 transition-colors"
                      style={{
                        backgroundColor:
                          rolePreview === "TECH" ? "var(--lp-amber-bg)" : "transparent",
                        color:
                          rolePreview === "TECH"
                            ? "var(--lp-amber-fg)"
                            : "var(--lp-faint)",
                      }}
                    >
                      Tech
                    </button>
                  </div>

                  {/* Tailored primary check-in CTA */}
                  <button
                    type="button"
                    onClick={() => onSetNewRepairOpen(true)}
                    data-ipad-new-repair="true"
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12px] font-bold transition-opacity hover:opacity-95 sm:px-3"
                    style={{
                      backgroundColor: "var(--lp-accent)",
                      color: "var(--lp-accent-fg)",
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{preset.primaryAction.label}</span>
                  </button>
                </div>
              </div>

              {/* Mobile view tabs strip inside iPad */}
              <div
                className="flex shrink-0 gap-1 overflow-x-auto border-b px-2.5 py-1.5 sm:hidden"
                style={{
                  backgroundColor: "var(--lp-surface)",
                  borderColor: "var(--lp-border)",
                }}
              >
                {navItems.map((item) => {
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeView(item.id)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-bold"
                      style={{
                        backgroundColor: active ? "var(--lp-accent)" : "var(--lp-card)",
                        color: active ? "var(--lp-accent-fg)" : "var(--lp-muted)",
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Smooth Internal Scrolling Viewport */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
                {activeView === "counter" ? (
                  <div className="flex flex-col gap-4" data-ipad-view="counter">
                    {/* Greeting & Primary/Secondary Action Strip */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h2
                          className="text-[20px] font-extrabold leading-tight tracking-[-0.02em]"
                          style={{ color: "var(--lp-ink)" }}
                        >
                          Hello, Alex
                        </h2>
                        <p
                          className="mt-0.5 text-[13px]"
                          style={{ color: "var(--lp-muted)" }}
                        >
                          {canSeeMoney
                            ? preset.counterSubtitle
                            : preset.techCounterSubtitle}
                        </p>
                      </div>

                      {!canSeeMoney ? (
                        <span
                          className="inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[11.5px] font-bold"
                          style={{
                            backgroundColor: "var(--lp-amber-bg)",
                            color: "var(--lp-amber-fg)",
                          }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          TECH view · Prices &amp; POS hidden
                        </span>
                      ) : null}
                    </div>

                    {/* Tailored Primary & Secondary Big Buttons */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => onSetNewRepairOpen(true)}
                        className="flex cursor-pointer items-center gap-3 rounded-[14px] p-3.5 text-left transition-transform active:scale-[0.99]"
                        style={{
                          backgroundColor: "var(--lp-accent)",
                          color: "var(--lp-accent-fg)",
                        }}
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: "var(--lp-accent-fg-soft)" }}
                        >
                          <Plus className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[15px] font-bold leading-tight">
                            {preset.primaryAction.label}
                          </span>
                          <span
                            className="mt-0.5 block text-[12px]"
                            style={{ color: "var(--lp-accent-fg-muted)" }}
                          >
                            {preset.primaryAction.subtitle}
                          </span>
                        </span>
                      </button>

                      {(() => {
                        const sec =
                          preset.secondaryAction.money && !canSeeMoney
                            ? preset.fallbackSecondaryAction
                            : preset.secondaryAction;
                        return (
                          <button
                            type="button"
                            onClick={() => handleCardDestination(sec.href)}
                            className="flex cursor-pointer items-center gap-3 rounded-[14px] border p-3.5 text-left transition-colors"
                            style={{
                              backgroundColor: "var(--lp-card)",
                              borderColor: "var(--lp-border-strong)",
                              color: "var(--lp-ink)",
                            }}
                          >
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                              style={{
                                backgroundColor: "var(--lp-surface)",
                                color: "var(--lp-accent-ink)",
                              }}
                            >
                              {sec.href.startsWith("/pos") ? (
                                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                              ) : sec.href.startsWith("/estimates") ? (
                                <FileText className="h-5 w-5" aria-hidden="true" />
                              ) : (
                                <Clock className="h-5 w-5" aria-hidden="true" />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[15px] font-bold leading-tight">
                                {sec.label}
                              </span>
                              <span
                                className="mt-0.5 block text-[12px]"
                                style={{ color: "var(--lp-muted)" }}
                              >
                                {sec.subtitle}
                              </span>
                            </span>
                          </button>
                        );
                      })()}
                    </div>

                    {/* Tailored Live Status Pills */}
                    <div className="flex flex-wrap gap-2">
                      {statusPills.map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => handleCardDestination(pill.href)}
                          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors"
                          style={{
                            backgroundColor: "var(--lp-card)",
                            borderColor: "var(--lp-border)",
                            color: "var(--lp-ink)",
                          }}
                        >
                          <span style={{ color: "var(--lp-muted)" }}>
                            {pill.label}
                          </span>
                          <span
                            className="lp-nums rounded-md px-1.5 py-0.5 text-[12px] font-extrabold"
                            style={{
                              backgroundColor: "var(--lp-accent-soft)",
                              color: "var(--lp-accent-ink)",
                            }}
                          >
                            {pill.value}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Tailored Counter Cards Grid */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                      {preset.counterCards
                        .filter((c) => !(c.money && !canSeeMoney))
                        .map((card) => {
                          const countVal = card.alertMetric
                            ? card.alertMetric === "ready"
                              ? metrics.ready
                              : card.alertMetric === "low"
                                ? metrics.low
                                : card.alertMetric === "unpaid"
                                  ? metrics.unpaid
                                  : card.alertMetric === "waitingParts"
                                    ? metrics.waitingParts
                                    : card.alertMetric === "pendingEstimates"
                                      ? metrics.pendingQuotes
                                      : metrics.enquiries
                            : card.metric === "open"
                              ? metrics.open
                              : card.metric === "inProgress"
                                ? metrics.inProgress
                                : card.metric === "booked"
                                  ? metrics.booked
                                  : null;

                          const suffix = card.alertMetric
                            ? card.alertSuffix
                            : card.metricSuffix;

                          return (
                            <button
                              key={card.id}
                              type="button"
                              onClick={() => handleCardDestination(card.href)}
                              className="group flex cursor-pointer flex-col justify-between gap-2.5 rounded-[14px] border p-3.5 text-left transition-colors"
                              style={{
                                backgroundColor: "var(--lp-card)",
                                borderColor: "var(--lp-border)",
                              }}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className="text-[14px] font-bold leading-snug"
                                  style={{ color: "var(--lp-ink)" }}
                                >
                                  {card.title}
                                </span>
                                {countVal !== null ? (
                                  <span
                                    className="lp-nums shrink-0 rounded-md px-2 py-0.5 text-[11.5px] font-bold"
                                    style={{
                                      backgroundColor:
                                        card.alertMetric && countVal > 0
                                          ? "var(--lp-accent-soft)"
                                          : "var(--lp-surface)",
                                      color:
                                        card.alertMetric && countVal > 0
                                          ? "var(--lp-accent-ink)"
                                          : "var(--lp-muted)",
                                    }}
                                  >
                                    {countVal} {suffix ?? ""}
                                  </span>
                                ) : (
                                  <ArrowRight
                                    className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                                    style={{ color: "var(--lp-faint)" }}
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <span
                                className="text-[12px] leading-snug"
                                style={{ color: "var(--lp-muted)" }}
                              >
                                {card.subtitle}
                              </span>
                            </button>
                          );
                        })}
                    </div>

                    {/* Live Bench Queue Snapshot */}
                    <div
                      className="overflow-hidden rounded-[14px] border"
                      style={{
                        backgroundColor: "var(--lp-card)",
                        borderColor: "var(--lp-border)",
                      }}
                    >
                      <div
                        className="flex items-center justify-between border-b px-3.5 py-2 text-[12px] font-bold"
                        style={{
                          backgroundColor: "var(--lp-surface)",
                          borderColor: "var(--lp-border)",
                          color: "var(--lp-muted)",
                        }}
                      >
                        <span>
                          {query
                            ? `Matching tickets (${matchingTickets.length})`
                            : "Active counter queue (click any ticket)"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onSetTicketFilter("ALL");
                            onChangeView("tickets");
                          }}
                          className="cursor-pointer font-bold hover:underline"
                          style={{ color: "var(--lp-accent-ink)" }}
                        >
                          View all ({matchingTickets.length}) →
                        </button>
                      </div>
                      <div
                        className="divide-y"
                        style={{ borderColor: "var(--lp-border)" }}
                      >
                        {matchingTickets.length === 0 ? (
                          <div
                            className="flex items-center justify-between gap-2 px-3.5 py-4 text-[12.5px]"
                            style={{ color: "var(--lp-muted)" }}
                          >
                            <span>No tickets match &ldquo;{search}&rdquo;.</span>
                            <button
                              type="button"
                              onClick={() => setSearch("")}
                              className="cursor-pointer font-bold hover:underline"
                              style={{ color: "var(--lp-accent-ink)" }}
                            >
                              Clear search
                            </button>
                          </div>
                        ) : (
                          matchingTickets.slice(0, 3).map((ticket) => {
                            const tone = statusBadgeColors(ticket.status);
                            return (
                              <button
                                key={ticket.id}
                                type="button"
                                onClick={() => {
                                  onSelectTicket(ticket.id);
                                  onChangeView("tickets");
                                }}
                                className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:opacity-90"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className="lp-nums text-[12px] font-bold"
                                      style={{ color: "var(--lp-accent-ink)" }}
                                    >
                                      #{ticket.number}
                                    </span>
                                    <span
                                      className="text-[13.5px] font-bold"
                                      style={{ color: "var(--lp-ink)" }}
                                    >
                                      {ticket.device}
                                    </span>
                                    <span
                                      className="hidden text-[12px] sm:inline"
                                      style={{ color: "var(--lp-faint)" }}
                                    >
                                      · {ticket.issue}
                                    </span>
                                  </div>
                                  <div
                                    className="mt-0.5 text-[11.5px]"
                                    style={{ color: "var(--lp-faint)" }}
                                  >
                                    {ticket.customerName} · Tech: {ticket.tech}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  {canSeeMoney ? (
                                    <span
                                      className="lp-nums text-[12px] font-bold"
                                      style={{ color: "var(--lp-ink)" }}
                                    >
                                      {formatCents(ticket.priceCents)}
                                    </span>
                                  ) : null}
                                  <span
                                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                    style={{ backgroundColor: tone.bg, color: tone.fg }}
                                  >
                                    {ticket.status}
                                  </span>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeView === "tickets" ? (
                  <div className="flex flex-col gap-3.5" data-ipad-view="tickets">
                    {/* Filter pills + New repair button */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(["ALL", ...TICKET_STATUS_FLOW] as const).map((status) => {
                          const active = ticketFilter === status;
                          return (
                            <button
                              key={status}
                              type="button"
                              onClick={() => onSetTicketFilter(status)}
                              className="cursor-pointer rounded-lg border px-2.5 py-1 text-[12px] font-bold transition-colors"
                              style={{
                                backgroundColor: active
                                  ? "var(--lp-accent)"
                                  : "var(--lp-card)",
                                borderColor: active
                                  ? "var(--lp-accent)"
                                  : "var(--lp-border)",
                                color: active
                                  ? "var(--lp-accent-fg)"
                                  : "var(--lp-muted)",
                              }}
                            >
                              {status === "ALL" ? `All (${state.tickets.length})` : status}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Split Ticket List + Ticket Inspector */}
                    <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_300px]">
                      {/* Ticket list */}
                      <div
                        className="overflow-hidden rounded-[14px] border"
                        style={{
                          backgroundColor: "var(--lp-card)",
                          borderColor: "var(--lp-border)",
                        }}
                      >
                        {filteredTickets.length === 0 ? (
                          <div
                            className="p-6 text-center text-[13px]"
                            style={{ color: "var(--lp-muted)" }}
                          >
                            No tickets match this filter. Try &ldquo;All&rdquo; or check in a new repair.
                          </div>
                        ) : (
                          <div
                            className="divide-y"
                            style={{ borderColor: "var(--lp-border)" }}
                          >
                            {filteredTickets.map((ticket) => {
                              const selected = activeTicket?.id === ticket.id;
                              const tone = statusBadgeColors(ticket.status);
                              return (
                                <button
                                  key={ticket.id}
                                  type="button"
                                  onClick={() => onSelectTicket(ticket.id)}
                                  className="flex w-full cursor-pointer items-start justify-between gap-3 px-3.5 py-3 text-left transition-colors"
                                  style={{
                                    backgroundColor: selected
                                      ? "var(--lp-accent-soft)"
                                      : "transparent",
                                  }}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span
                                        className="lp-nums text-[12px] font-extrabold"
                                        style={{ color: "var(--lp-accent-ink)" }}
                                      >
                                        #{ticket.number}
                                      </span>
                                      <span
                                        className="text-[13.5px] font-bold"
                                        style={{ color: "var(--lp-ink)" }}
                                      >
                                        {ticket.device}
                                      </span>
                                    </div>
                                    <p
                                      className="mt-0.5 line-clamp-1 text-[12px]"
                                      style={{ color: "var(--lp-muted)" }}
                                    >
                                      {ticket.issue}
                                    </p>
                                    <div
                                      className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px]"
                                      style={{ color: "var(--lp-faint)" }}
                                    >
                                      <span>{ticket.customerName}</span>
                                      <span>·</span>
                                      <span>{ticket.dueLabel}</span>
                                      {canSeeMoney ? (
                                        <>
                                          <span>·</span>
                                          <span
                                            className="lp-nums font-bold"
                                            style={{ color: "var(--lp-ink)" }}
                                          >
                                            {formatCents(ticket.priceCents)}
                                            {ticket.paid ? " (Paid)" : ""}
                                          </span>
                                        </>
                                      ) : null}
                                    </div>
                                  </div>

                                  <span
                                    className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                    style={{ backgroundColor: tone.bg, color: tone.fg }}
                                  >
                                    {ticket.status}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Selected Ticket Detail Card */}
                      {activeTicket ? (
                        <div
                          data-ipad-ticket-detail="true"
                          className="flex flex-col gap-3 rounded-[14px] border p-4"
                          style={{
                            backgroundColor: "var(--lp-card)",
                            borderColor: "var(--lp-border-strong)",
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span
                                className="lp-nums text-[12px] font-extrabold"
                                style={{ color: "var(--lp-accent-ink)" }}
                              >
                                #{activeTicket.number}
                              </span>
                              <h3
                                className="text-[16px] font-extrabold leading-snug"
                                style={{ color: "var(--lp-ink)" }}
                              >
                                {activeTicket.device}
                              </h3>
                            </div>
                            <span
                              className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                              style={{
                                backgroundColor: statusBadgeColors(activeTicket.status).bg,
                                color: statusBadgeColors(activeTicket.status).fg,
                              }}
                            >
                              {activeTicket.status}
                            </span>
                          </div>

                          <p
                            className="text-[12.5px] leading-relaxed"
                            style={{ color: "var(--lp-muted)" }}
                          >
                            {activeTicket.issue}
                          </p>

                          {/* 4-stage visual progress bar */}
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1">
                              {TICKET_STATUS_FLOW.slice(0, 4).map((stage, i) => {
                                const curIdx = TICKET_STATUS_FLOW.indexOf(
                                  activeTicket.status,
                                );
                                const reached = curIdx >= i;
                                return (
                                  <span
                                    key={stage}
                                    className="h-1.5 flex-1 rounded-full"
                                    style={{
                                      backgroundColor: reached
                                        ? curIdx >= 3
                                          ? "var(--lp-green-fg)"
                                          : "var(--lp-accent)"
                                        : "var(--lp-surface)",
                                    }}
                                  />
                                );
                              })}
                            </div>
                            <div
                              className="flex justify-between text-[10.5px] font-semibold"
                              style={{ color: "var(--lp-faint)" }}
                            >
                              <span>Check-in</span>
                              <span>Bench</span>
                              <span>Parts</span>
                              <span>Ready</span>
                            </div>
                          </div>

                          {/* Bench note */}
                          <div
                            className="rounded-xl border p-2.5 text-[12px] leading-snug"
                            style={{
                              backgroundColor: "var(--lp-surface)",
                              borderColor: "var(--lp-border)",
                              color: "var(--lp-muted)",
                            }}
                          >
                            <span
                              className="block text-[11px] font-bold uppercase tracking-wide"
                              style={{ color: "var(--lp-faint)" }}
                            >
                              Bench note · Tech {activeTicket.tech}
                            </span>
                            <span className="mt-1 block">{activeTicket.note}</span>
                          </div>

                          {/* Customer & financial summary (financials hidden in TECH view) */}
                          <div
                            className="flex flex-col gap-1 border-t pt-2.5 text-[12.5px]"
                            style={{ borderColor: "var(--lp-border)" }}
                          >
                            <div className="flex justify-between">
                              <span style={{ color: "var(--lp-faint)" }}>Customer</span>
                              <span className="font-semibold" style={{ color: "var(--lp-ink)" }}>
                                {activeTicket.customerName}
                              </span>
                            </div>
                            {canSeeMoney ? (
                              <>
                                <div className="flex justify-between">
                                  <span style={{ color: "var(--lp-faint)" }}>Estimate</span>
                                  <span
                                    className="lp-nums font-bold"
                                    style={{ color: "var(--lp-ink)" }}
                                  >
                                    {formatCents(activeTicket.priceCents)}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span style={{ color: "var(--lp-faint)" }}>Payment</span>
                                  <span
                                    className="font-bold"
                                    style={{
                                      color: activeTicket.paid
                                        ? "var(--lp-green-fg)"
                                        : "var(--lp-amber-fg)",
                                    }}
                                  >
                                    {activeTicket.paid ? "Paid in full" : "Balance due"}
                                  </span>
                                </div>
                              </>
                            ) : null}
                          </div>

                          {/* Interactive ticket actions */}
                          <div className="flex flex-col gap-2 pt-1">
                            {activeTicket.status !== "Picked Up" ? (
                              <button
                                type="button"
                                onClick={() => onAdvanceTicket(activeTicket.id)}
                                data-ipad-advance-ticket="true"
                                className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold"
                                style={{
                                  backgroundColor: "var(--lp-accent)",
                                  color: "var(--lp-accent-fg)",
                                }}
                              >
                                Advance to {nextTicketStatus(activeTicket.status)}
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}

                            {canSeeMoney && activeTicket.quoteStatus === "PENDING" ? (
                              <button
                                type="button"
                                onClick={() => onApproveQuote(activeTicket.id)}
                                className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12.5px] font-bold"
                                style={{
                                  backgroundColor: "var(--lp-green-bg)",
                                  borderColor: "var(--lp-green-fg)",
                                  color: "var(--lp-green-fg)",
                                }}
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Approve quote ({formatCents(activeTicket.priceCents)})
                              </button>
                            ) : null}

                            {canSeeMoney && !activeTicket.paid ? (
                              <button
                                type="button"
                                onClick={() => onMarkPaid(activeTicket.id)}
                                className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12.5px] font-bold"
                                style={{
                                  backgroundColor: "var(--lp-card-subtle)",
                                  borderColor: "var(--lp-border-strong)",
                                  color: "var(--lp-ink)",
                                }}
                              >
                                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                                Take payment ({formatCents(activeTicket.priceCents)})
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => {
                                onSelectTicket(activeTicket.id);
                                onChangeView("portal");
                              }}
                              className="inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-semibold hover:underline"
                              style={{ color: "var(--lp-accent-ink)" }}
                            >
                              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                              Preview Customer Portal →
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {activeView === "quotes_pos" ? (
                  <div className="flex flex-col gap-4" data-ipad-view="quotes_pos">
                    {!canSeeMoney ? (
                      <div
                        className="rounded-[16px] border p-6 text-center"
                        style={{
                          backgroundColor: "var(--lp-amber-bg)",
                          borderColor: "var(--lp-amber-fg)",
                          color: "var(--lp-amber-fg)",
                        }}
                      >
                        <ShieldCheck className="mx-auto h-8 w-8" aria-hidden="true" />
                        <h3 className="mt-2 text-[16px] font-extrabold">
                          Hidden for Technician (TECH) accounts
                        </h3>
                        <p className="mx-auto mt-1 max-w-md text-[13px] opacity-90">
                          Bench technicians focus strictly on diagnostics and repairs — they never see POS totals, quotes, or payment balances.
                        </p>
                        <button
                          type="button"
                          onClick={() => onChangeRolePreview("OWNER")}
                          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold"
                          style={{
                            backgroundColor: "var(--lp-accent)",
                            color: "var(--lp-accent-fg)",
                          }}
                        >
                          Switch back to Owner view
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Financial KPI summary strip */}
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          <div
                            className="rounded-[14px] border p-3.5"
                            style={{
                              backgroundColor: "var(--lp-card)",
                              borderColor: "var(--lp-border)",
                            }}
                          >
                            <div className="text-[12px] font-semibold" style={{ color: "var(--lp-muted)" }}>
                              Quotes awaiting approval
                            </div>
                            <div
                              className="lp-nums mt-1 text-[22px] font-extrabold"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              {metrics.pendingQuotes}
                            </div>
                          </div>
                          <div
                            className="rounded-[14px] border p-3.5"
                            style={{
                              backgroundColor: "var(--lp-card)",
                              borderColor: "var(--lp-border)",
                            }}
                          >
                            <div className="text-[12px] font-semibold" style={{ color: "var(--lp-muted)" }}>
                              Unpaid repair balances
                            </div>
                            <div
                              className="lp-nums mt-1 text-[22px] font-extrabold"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              {metrics.unpaid}
                            </div>
                          </div>
                          <div
                            className="rounded-[14px] border p-3.5"
                            style={{
                              backgroundColor: "var(--lp-green-bg)",
                              borderColor: "var(--lp-green-fg)",
                            }}
                          >
                            <div className="text-[12px] font-semibold" style={{ color: "var(--lp-green-fg)" }}>
                              Collected in sandbox
                            </div>
                            <div
                              className="lp-nums mt-1 text-[22px] font-extrabold"
                              style={{ color: "var(--lp-green-fg)" }}
                            >
                              {formatCents(metrics.collectedCents)}
                            </div>
                          </div>
                        </div>

                        {/* Phone & Tablet gets Quick Accessory POS */}
                        {isPhonePosShop && state.posItems.length > 0 ? (
                          <div
                            className="rounded-[16px] border p-4"
                            style={{
                              backgroundColor: "var(--lp-card)",
                              borderColor: "var(--lp-border)",
                            }}
                          >
                            <div className="mb-3 flex items-center justify-between">
                              <h3
                                className="text-[14.5px] font-extrabold"
                                style={{ color: "var(--lp-ink)" }}
                              >
                                Quick Accessory POS
                              </h3>
                              <span
                                className="text-[12px] font-medium"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                Tap an accessory to add to register
                              </span>
                            </div>

                            <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_240px]">
                              <div className="grid grid-cols-2 gap-2">
                                {state.posItems.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => onAddPosItem(item.id)}
                                    className="flex cursor-pointer flex-col justify-between gap-1.5 rounded-xl border p-3 text-left transition-colors"
                                    style={{
                                      backgroundColor: "var(--lp-card-subtle)",
                                      borderColor: "var(--lp-border)",
                                    }}
                                  >
                                    <span
                                      className="text-[13px] font-bold leading-snug"
                                      style={{ color: "var(--lp-ink)" }}
                                    >
                                      {item.name}
                                    </span>
                                    <span className="flex items-center justify-between text-[12px]">
                                      <span style={{ color: "var(--lp-faint)" }}>
                                        {item.category}
                                      </span>
                                      <span
                                        className="lp-nums font-extrabold"
                                        style={{ color: "var(--lp-accent-ink)" }}
                                      >
                                        + {formatCents(item.priceCents)}
                                      </span>
                                    </span>
                                  </button>
                                ))}
                              </div>

                              <div
                                className="flex flex-col justify-between gap-3 rounded-xl border p-3"
                                style={{
                                  backgroundColor: "var(--lp-surface)",
                                  borderColor: "var(--lp-border)",
                                }}
                              >
                                <div>
                                  <div
                                    className="text-[12px] font-bold uppercase tracking-wide"
                                    style={{ color: "var(--lp-faint)" }}
                                  >
                                    Register cart
                                  </div>
                                  {state.posCart.length === 0 ? (
                                    <p
                                      className="mt-2 text-[12.5px]"
                                      style={{ color: "var(--lp-muted)" }}
                                    >
                                      Tap an item on the left to ring up a quick counter sale.
                                    </p>
                                  ) : (
                                    <ul className="mt-2 flex flex-col gap-1.5">
                                      {state.posCart.map((line) => (
                                        <li
                                          key={line.itemId}
                                          className="flex items-center justify-between gap-2 text-[12px]"
                                        >
                                          <span
                                            className="min-w-0 flex-1 truncate font-semibold"
                                            style={{ color: "var(--lp-ink)" }}
                                          >
                                            {line.qty}x {line.name}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => onDecrementPosItem(line.itemId)}
                                            aria-label={`Remove one ${line.name}`}
                                            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border"
                                            style={{
                                              borderColor: "var(--lp-border-strong)",
                                              color: "var(--lp-muted)",
                                            }}
                                          >
                                            <Minus className="h-3 w-3" aria-hidden="true" />
                                          </button>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>

                                <div
                                  className="border-t pt-2.5"
                                  style={{ borderColor: "var(--lp-border)" }}
                                >
                                  <div className="mb-2 flex items-center justify-between text-[13px] font-extrabold">
                                    <span style={{ color: "var(--lp-muted)" }}>Total</span>
                                    <span className="lp-nums" style={{ color: "var(--lp-ink)" }}>
                                      {formatCents(posSubtotal)}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={state.posCart.length === 0}
                                    onClick={onCheckoutPos}
                                    className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-bold disabled:cursor-not-allowed disabled:opacity-45"
                                    style={{
                                      backgroundColor: "var(--lp-accent)",
                                      color: "var(--lp-accent-fg)",
                                    }}
                                  >
                                    <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                                    Take payment
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {/* Repair Quotes & Invoices List */}
                        <div
                          className="overflow-hidden rounded-[16px] border"
                          style={{
                            backgroundColor: "var(--lp-card)",
                            borderColor: "var(--lp-border)",
                          }}
                        >
                          <div
                            className="border-b px-4 py-2.5 text-[13px] font-bold"
                            style={{
                              backgroundColor: "var(--lp-surface)",
                              borderColor: "var(--lp-border)",
                              color: "var(--lp-ink)",
                            }}
                          >
                            Repair quotes &amp; invoices
                          </div>
                          <div
                            className="divide-y"
                            style={{ borderColor: "var(--lp-border)" }}
                          >
                            {matchingTickets.map((t) => (
                              <div
                                key={t.id}
                                className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className="lp-nums text-[12px] font-bold"
                                      style={{ color: "var(--lp-accent-ink)" }}
                                    >
                                      #{t.number}
                                    </span>
                                    <span
                                      className="text-[13.5px] font-bold"
                                      style={{ color: "var(--lp-ink)" }}
                                    >
                                      {t.device}
                                    </span>
                                    <span
                                      className="text-[12px]"
                                      style={{ color: "var(--lp-faint)" }}
                                    >
                                      · {t.customerName}
                                    </span>
                                  </div>
                                  <div
                                    className="mt-0.5 text-[12px]"
                                    style={{ color: "var(--lp-muted)" }}
                                  >
                                    {t.issue}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className="lp-nums text-[13.5px] font-extrabold"
                                    style={{ color: "var(--lp-ink)" }}
                                  >
                                    {formatCents(t.priceCents)}
                                  </span>

                                  {t.quoteStatus === "PENDING" ? (
                                    <button
                                      type="button"
                                      onClick={() => onApproveQuote(t.id)}
                                      data-ipad-approve-quote={t.id}
                                      className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-[12px] font-bold"
                                      style={{
                                        backgroundColor: "var(--lp-amber-bg)",
                                        borderColor: "var(--lp-amber-fg)",
                                        color: "var(--lp-amber-fg)",
                                      }}
                                    >
                                      Approve quote
                                    </button>
                                  ) : null}

                                  {t.paid ? (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-bold"
                                      style={{
                                        backgroundColor: "var(--lp-green-bg)",
                                        color: "var(--lp-green-fg)",
                                      }}
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      Paid
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onMarkPaid(t.id)}
                                      data-ipad-take-payment={t.id}
                                      className="cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-bold"
                                      style={{
                                        backgroundColor: "var(--lp-accent)",
                                        color: "var(--lp-accent-fg)",
                                      }}
                                    >
                                      Take payment
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}

                {activeView === "stock" ? (
                  <div className="flex flex-col gap-3.5" data-ipad-view="stock">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLowStockOnly(false)}
                          className="cursor-pointer rounded-lg border px-3 py-1.5 text-[12px] font-bold"
                          style={{
                            backgroundColor: !lowStockOnly
                              ? "var(--lp-accent)"
                              : "var(--lp-card)",
                            borderColor: !lowStockOnly
                              ? "var(--lp-accent)"
                              : "var(--lp-border)",
                            color: !lowStockOnly
                              ? "var(--lp-accent-fg)"
                              : "var(--lp-muted)",
                          }}
                        >
                          All parts ({state.parts.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setLowStockOnly(true)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-bold"
                          style={{
                            backgroundColor: lowStockOnly
                              ? "var(--lp-amber-bg)"
                              : "var(--lp-card)",
                            borderColor: lowStockOnly
                              ? "var(--lp-amber-fg)"
                              : "var(--lp-border)",
                            color: lowStockOnly
                              ? "var(--lp-amber-fg)"
                              : "var(--lp-muted)",
                          }}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Low stock ({metrics.low})
                        </button>
                      </div>
                      <span className="text-[12px]" style={{ color: "var(--lp-faint)" }}>
                        Tap Use or Restock to test live alerts
                      </span>
                    </div>

                    <div
                      className="overflow-hidden rounded-[14px] border"
                      style={{
                        backgroundColor: "var(--lp-card)",
                        borderColor: "var(--lp-border)",
                      }}
                    >
                      <div
                        className="divide-y"
                        style={{ borderColor: "var(--lp-border)" }}
                      >
                        {filteredParts.map((part) => {
                          const isLow = part.qty <= part.minQty;
                          return (
                            <div
                              key={part.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className="text-[13.5px] font-bold"
                                    style={{ color: "var(--lp-ink)" }}
                                  >
                                    {part.name}
                                  </span>
                                  {isLow ? (
                                    <span
                                      className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                                      style={{
                                        backgroundColor: "var(--lp-red-bg)",
                                        color: "var(--lp-red-fg)",
                                      }}
                                    >
                                      Low stock
                                    </span>
                                  ) : (
                                    <span
                                      className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                                      style={{
                                        backgroundColor: "var(--lp-green-bg)",
                                        color: "var(--lp-green-fg)",
                                      }}
                                    >
                                      In stock
                                    </span>
                                  )}
                                </div>
                                <div
                                  className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px]"
                                  style={{ color: "var(--lp-faint)" }}
                                >
                                  <span className="lp-nums">{part.sku}</span>
                                  <span>·</span>
                                  <span>{part.category}</span>
                                  <span>·</span>
                                  <span>Min {part.minQty}</span>
                                  {canSeeMoney ? (
                                    <>
                                      <span>·</span>
                                      <span className="lp-nums font-semibold">
                                        Cost {formatCents(part.priceCents)}
                                      </span>
                                    </>
                                  ) : null}
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className="lp-nums min-w-[46px] text-center text-[15px] font-extrabold"
                                  style={{ color: "var(--lp-ink)" }}
                                >
                                  {part.qty}
                                </span>
                                <button
                                  type="button"
                                  disabled={part.qty === 0}
                                  onClick={() => onAdjustPartQty(part.id, -1)}
                                  className="cursor-pointer rounded-lg border px-2.5 py-1 text-[12px] font-bold disabled:opacity-40"
                                  style={{
                                    backgroundColor: "var(--lp-surface)",
                                    borderColor: "var(--lp-border-strong)",
                                    color: "var(--lp-ink)",
                                  }}
                                >
                                  - Use 1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAdjustPartQty(part.id, 5)}
                                  className="cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-bold"
                                  style={{
                                    backgroundColor: "var(--lp-accent-soft)",
                                    color: "var(--lp-accent-ink)",
                                  }}
                                >
                                  + Restock 5
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeView === "portal" ? (
                  <div className="flex flex-col gap-4" data-ipad-view="portal">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3
                          className="text-[15px] font-extrabold"
                          style={{ color: "var(--lp-ink)" }}
                        >
                          Live Customer Portal Preview
                        </h3>
                        <p className="text-[12.5px]" style={{ color: "var(--lp-muted)" }}>
                          What your customer sees when they tap their repair link — interactive!
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {state.tickets.slice(0, 4).map((t) => {
                          const active = activeTicket?.id === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onSelectTicket(t.id)}
                              className="lp-nums cursor-pointer rounded-lg border px-2.5 py-1 text-[12px] font-bold"
                              style={{
                                backgroundColor: active
                                  ? "var(--lp-accent)"
                                  : "var(--lp-card)",
                                borderColor: active
                                  ? "var(--lp-accent)"
                                  : "var(--lp-border)",
                                color: active
                                  ? "var(--lp-accent-fg)"
                                  : "var(--lp-muted)",
                              }}
                            >
                              #{t.number}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {activeTicket ? (
                      <div className="mx-auto w-full max-w-[360px]">
                        <div
                          className="rounded-[26px] border-[5px] p-1"
                          style={{
                            backgroundColor: "var(--lp-bezel)",
                            borderColor: "var(--lp-bezel-border)",
                          }}
                        >
                          <div
                            className="rounded-[20px] p-4"
                            style={{ backgroundColor: "var(--lp-card)" }}
                          >
                            <div
                              className="mx-auto mb-3 h-1 w-12 rounded-full opacity-25"
                              style={{ backgroundColor: "var(--lp-ink)" }}
                            />
                            <div className="flex items-center justify-between text-[11.5px] font-bold">
                              <span style={{ color: "var(--lp-accent-ink)" }}>
                                {preset.demoShopName}
                              </span>
                              <span className="lp-nums" style={{ color: "var(--lp-faint)" }}>
                                #{activeTicket.number}
                              </span>
                            </div>

                            <h4
                              className="mt-2 text-[17px] font-extrabold leading-snug"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              {activeTicket.device}
                            </h4>
                            <p
                              className="mt-0.5 text-[12.5px]"
                              style={{ color: "var(--lp-muted)" }}
                            >
                              {activeTicket.issue}
                            </p>

                            {/* 3-step live tracker */}
                            <div className="mt-4">
                              <div className="flex items-center gap-1.5">
                                {(["Checked In", "In Progress", "Ready for Pickup"] as const).map(
                                  (stage, idx) => {
                                    const cur = TICKET_STATUS_FLOW.indexOf(
                                      activeTicket.status,
                                    );
                                    const active =
                                      idx === 0
                                        ? true
                                        : idx === 1
                                          ? cur >= 1
                                          : cur >= 3;
                                    return (
                                      <span
                                        key={stage}
                                        className="h-2 flex-1 rounded-full"
                                        style={{
                                          backgroundColor: active
                                            ? idx === 2
                                              ? "var(--lp-green-fg)"
                                              : "var(--lp-accent)"
                                            : "var(--lp-surface)",
                                        }}
                                      />
                                    );
                                  },
                                )}
                              </div>
                              <div
                                className="mt-1.5 flex justify-between text-[11px] font-semibold"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                <span>Checked in</span>
                                <span>On bench</span>
                                <span
                                  style={{
                                    color:
                                      TICKET_STATUS_FLOW.indexOf(activeTicket.status) >= 3
                                        ? "var(--lp-green-fg)"
                                        : "var(--lp-faint)",
                                  }}
                                >
                                  Ready
                                </span>
                              </div>
                            </div>

                            <div
                              className="mt-3.5 rounded-xl border p-3 text-[12px]"
                              style={{
                                backgroundColor: "var(--lp-surface)",
                                borderColor: "var(--lp-border)",
                                color: "var(--lp-muted)",
                              }}
                            >
                              <strong style={{ color: "var(--lp-ink)" }}>
                                Current status: {activeTicket.status}
                              </strong>
                              <p className="mt-1">{activeTicket.note}</p>
                            </div>

                            {/* Interactive customer quote approval & online pay */}
                            {canSeeMoney ? (
                              <div className="mt-3.5 flex flex-col gap-2">
                                {activeTicket.quoteStatus === "PENDING" ? (
                                  <button
                                    type="button"
                                    onClick={() => onApproveQuote(activeTicket.id)}
                                    className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold"
                                    style={{
                                      backgroundColor: "var(--lp-accent)",
                                      color: "var(--lp-accent-fg)",
                                    }}
                                  >
                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                    Approve quote ({formatCents(activeTicket.priceCents)})
                                  </button>
                                ) : null}

                                {activeTicket.paid ? (
                                  <div
                                    className="rounded-xl p-3 text-[12.5px] font-bold"
                                    style={{
                                      backgroundColor: "var(--lp-green-bg)",
                                      color: "var(--lp-green-fg)",
                                    }}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                      Paid {formatCents(activeTicket.priceCents)} · Receipt sent
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onMarkPaid(activeTicket.id)}
                                    className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-bold"
                                    style={{
                                      backgroundColor: "var(--lp-green-bg)",
                                      borderColor: "var(--lp-green-fg)",
                                      color: "var(--lp-green-fg)",
                                    }}
                                  >
                                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                                    Pay balance online ({formatCents(activeTicket.priceCents)})
                                  </button>
                                )}
                              </div>
                            ) : (
                              <p
                                className="mt-3 text-center text-[11.5px]"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                Prices hidden in TECH role preview
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Subtle iPad Home Bar Indicator */}
          <div
            aria-hidden="true"
            className="flex h-4 shrink-0 items-center justify-center"
            style={{ backgroundColor: "var(--lp-bg)" }}
          >
            <span
              className="h-1 w-28 rounded-full opacity-25"
              style={{ backgroundColor: "var(--lp-ink)" }}
            />
          </div>

          {/* Interactive New Repair Sheet scoped inside the iPad glass */}
          {newRepairOpen ? (
            <SandboxNewRepairDialog
              key={state.shopType}
              shopType={state.shopType}
              canSeeMoney={canSeeMoney}
              onClose={() => onSetNewRepairOpen(false)}
              onCreateTicket={onCreateTicket}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SandboxNewRepairDialog({
  shopType,
  canSeeMoney,
  onClose,
  onCreateTicket,
}: {
  shopType: ShopTypeId;
  canSeeMoney: boolean;
  onClose: () => void;
  onCreateTicket: (input: {
    customerName: string;
    customerPhone: string;
    device: string;
    issue: string;
    priceDollars: string;
  }) => void;
}) {
  const preset = getShopTypePreset(shopType);
  const sample = getSampleIntakeForShopType(shopType);
  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [device, setDevice] = React.useState("");
  const [issue, setIssue] = React.useState("");
  const [priceDollars, setPriceDollars] = React.useState("");

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const fillSample = () => {
    setCustomerName(sample.customerName);
    setCustomerPhone(sample.customerPhone);
    setDevice(sample.device);
    setIssue(sample.issue);
    setPriceDollars(sample.priceDollars);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateTicket({
      customerName: customerName.trim() || sample.customerName,
      customerPhone: customerPhone.trim() || sample.customerPhone,
      device: device.trim() || sample.device,
      issue: issue.trim() || sample.issue,
      priceDollars: canSeeMoney ? priceDollars.trim() || sample.priceDollars : "0",
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sandbox-new-repair-title"
      data-ipad-new-repair-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-full w-full max-w-[440px] flex-col gap-3 overflow-y-auto rounded-[18px] border p-4 shadow-2xl sm:gap-3.5 sm:p-5"
        style={{
          backgroundColor: "var(--lp-card)",
          borderColor: "var(--lp-border-strong)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3
              id="sandbox-new-repair-title"
              className="text-[17px] font-extrabold"
              style={{ color: "var(--lp-ink)" }}
            >
              {preset.primaryAction.label}
            </h3>
            <p className="text-[12.5px]" style={{ color: "var(--lp-muted)" }}>
              Sandbox intake — updates your iPad live with zero DB writes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new repair dialog"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg"
            style={{ color: "var(--lp-faint)" }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={fillSample}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[12.5px] font-bold"
          style={{
            backgroundColor: "var(--lp-accent-soft)",
            borderColor: "var(--lp-brand-badge-border)",
            color: "var(--lp-accent-ink)",
          }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Fill realistic {preset.shortName} sample
        </button>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[12px] font-semibold">
            <span style={{ color: "var(--lp-muted)" }}>Customer name</span>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={sample.customerName}
              className="lp-input h-10 rounded-lg border px-3 text-[13.5px]"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border-strong)",
                color: "var(--lp-ink)",
              }}
            />
          </label>

          <label className="flex flex-col gap-1 text-[12px] font-semibold">
            <span style={{ color: "var(--lp-muted)" }}>Phone</span>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder={sample.customerPhone}
              className="lp-input h-10 rounded-lg border px-3 text-[13.5px]"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border-strong)",
                color: "var(--lp-ink)",
              }}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-[12px] font-semibold">
          <span style={{ color: "var(--lp-muted)" }}>Device / model</span>
          <input
            type="text"
            value={device}
            onChange={(e) => setDevice(e.target.value)}
            placeholder={sample.device}
            className="lp-input h-10 rounded-lg border px-3 text-[13.5px]"
            style={{
              backgroundColor: "var(--lp-surface)",
              borderColor: "var(--lp-border-strong)",
              color: "var(--lp-ink)",
            }}
          />
        </label>

        <label className="flex flex-col gap-1 text-[12px] font-semibold">
          <span style={{ color: "var(--lp-muted)" }}>Issue / fault description</span>
          <input
            type="text"
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
            placeholder={sample.issue}
            className="lp-input h-10 rounded-lg border px-3 text-[13.5px]"
            style={{
              backgroundColor: "var(--lp-surface)",
              borderColor: "var(--lp-border-strong)",
              color: "var(--lp-ink)",
            }}
          />
        </label>

        {canSeeMoney ? (
          <label className="flex flex-col gap-1 text-[12px] font-semibold">
            <span style={{ color: "var(--lp-muted)" }}>Estimated price ($)</span>
            <input
              type="text"
              inputMode="decimal"
              value={priceDollars}
              onChange={(e) => setPriceDollars(e.target.value)}
              placeholder={sample.priceDollars}
              className="lp-input h-10 w-36 rounded-lg border px-3 text-[13.5px]"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border-strong)",
                color: "var(--lp-ink)",
              }}
            />
          </label>
        ) : null}

        <div className="mt-1 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-xl border px-4 text-[13px] font-semibold"
            style={{
              backgroundColor: "var(--lp-surface)",
              borderColor: "var(--lp-border)",
              color: "var(--lp-muted)",
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            data-ipad-submit-repair="true"
            className="h-10 cursor-pointer rounded-xl px-4 text-[13px] font-bold"
            style={{
              backgroundColor: "var(--lp-accent)",
              color: "var(--lp-accent-fg)",
            }}
          >
            Check in repair
          </button>
        </div>
      </form>
    </div>
  );
}
