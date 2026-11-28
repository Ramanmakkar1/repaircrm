"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  CalendarDays,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  Laptop,
  LayoutGrid,
  Mail,
  Megaphone,
  Microscope,
  Monitor,
  Package,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Truck,
  Tv,
  Users,
  Wrench,
} from "lucide-react";
import { cn } from "@/components/ui/cn";
import { LinkPending } from "@/components/ui/link-pending";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { SetupProgressBar } from "@/components/onboarding/setup-progress-bar";
import { HomeTabs, type HomeTab } from "@/components/counter/home-tabs";
import {
  AttentionList,
  SettingsLink,
  type AttentionItem,
} from "@/components/counter/start-panel";
import {
  type CounterCardDef,
  type CounterCardIconKey,
  type CounterMetricKey,
  type StatusTone,
} from "@/lib/shop-profile-ui";

export type CounterMetrics = Record<CounterMetricKey, number>;

function CardGlyph({
  icon,
  className,
}: {
  icon: CounterCardIconKey;
  className?: string;
}) {
  switch (icon) {
    case "smartphone":
      return <Smartphone className={className} aria-hidden />;
    case "laptop":
      return <Laptop className={className} aria-hidden />;
    case "cpu":
      return <Cpu className={className} aria-hidden />;
    case "tv":
      return <Tv className={className} aria-hidden />;
    case "wrench":
      return <Wrench className={className} aria-hidden />;
    case "shopping_bag":
      return <ShoppingBag className={className} aria-hidden />;
    case "package":
      return <Package className={className} aria-hidden />;
    case "receipt":
      return <Receipt className={className} aria-hidden />;
    case "file_text":
      return <FileText className={className} aria-hidden />;
    case "calendar":
      return <CalendarDays className={className} aria-hidden />;
    case "users":
      return <Users className={className} aria-hidden />;
    case "check_circle":
      return <CheckCircle2 className={className} aria-hidden />;
    case "clock":
      return <Clock className={className} aria-hidden />;
    case "microscope":
      return <Microscope className={className} aria-hidden />;
    case "mail":
      return <Mail className={className} aria-hidden />;
    case "shield_check":
      return <ShieldCheck className={className} aria-hidden />;
    case "truck":
      return <Truck className={className} aria-hidden />;
    case "alert_triangle":
      return <AlertTriangle className={className} aria-hidden />;
    case "bar_chart":
      return <BarChart3 className={className} aria-hidden />;
    case "monitor":
      return <Monitor className={className} aria-hidden />;
    case "megaphone":
      return <Megaphone className={className} aria-hidden />;
    case "grid":
      return <LayoutGrid className={className} aria-hidden />;
  }
}

function toneChipClasses(tone: StatusTone): string {
  switch (tone) {
    case "new":
      return "bg-status-new-bg text-status-new-fg";
    case "in-progress":
      return "bg-status-in-progress-bg text-status-in-progress-fg";
    case "waiting":
      return "bg-status-waiting-bg text-status-waiting-fg";
    case "ready":
      return "bg-status-ready-bg text-status-ready-fg";
    case "resolved":
      return "bg-status-resolved-bg text-status-resolved-fg";
    case "overdue":
      return "bg-status-overdue-bg text-status-overdue-fg";
    case "neutral":
      return "bg-surface-hover text-foreground";
  }
}

function toneDotClasses(tone: StatusTone): string {
  switch (tone) {
    case "new":
      return "bg-status-new";
    case "in-progress":
      return "bg-status-in-progress";
    case "waiting":
      return "bg-status-waiting";
    case "ready":
      return "bg-status-ready";
    case "resolved":
      return "bg-status-resolved";
    case "overdue":
      return "bg-status-overdue";
    case "neutral":
      return "bg-muted-foreground";
  }
}

/**
 * Modern, icon-and-status counter card (48px+ touch target, clean hairline
 * border, live status count, zero dated stock photography).
 */
function CounterActionCard({
  card,
  metrics,
  prefetch = false,
}: {
  card: CounterCardDef;
  metrics: CounterMetrics;
  prefetch?: boolean;
}) {
  const alertCount = card.alertMetric ? metrics[card.alertMetric] : 0;
  const metricCount = card.metric ? metrics[card.metric] : null;
  const showAlert = Boolean(card.alertMetric && alertCount > 0);
  const showMetric = !showAlert && metricCount !== null;

  return (
    <Link
      href={card.href}
      prefetch={prefetch}
      data-touch-control
      className={cn(
        "rf-lift group relative flex min-h-[124px] flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-left",
        "hover:border-border-strong hover:bg-surface-hover",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            toneChipClasses(card.tone),
          )}
        >
          <CardGlyph icon={card.icon} className="size-5" />
        </span>

        {showAlert ? (
          <span
            className={cn(
              "rf-num inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[12px] font-semibold",
              toneChipClasses(card.tone),
            )}
          >
            <span className={cn("size-1.5 rounded-full", toneDotClasses(card.tone))} aria-hidden />
            {alertCount} {card.alertSuffix ?? ""}
          </span>
        ) : showMetric ? (
          <span className="rf-num inline-flex items-center rounded-md bg-surface-hover px-2 py-0.5 text-[12px] font-semibold text-muted-foreground">
            {metricCount} {card.metricSuffix ?? ""}
          </span>
        ) : (
          <ArrowRight
            className="mt-1 size-4 shrink-0 text-faint-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
            aria-hidden
          />
        )}
      </div>

      <div className="min-w-0">
        <span className="block text-[15.5px] font-semibold leading-snug text-foreground">
          {card.title}
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
          {card.subtitle}
        </span>
      </div>

      <LinkPending />
    </Link>
  );
}

const STOCK_CARDS: readonly CounterCardDef[] = [
  {
    id: "view-stock",
    title: "View & add stock",
    subtitle: "Search parts, adjust quantities",
    href: "/inventory",
    icon: "package",
    tone: "new",
  },
  {
    id: "low-stock",
    title: "Low stock alerts",
    subtitle: "Parts running low or out",
    href: "/inventory?filter=low",
    icon: "alert_triangle",
    tone: "in-progress",
    alertMetric: "low",
    alertSuffix: "low",
  },
  {
    id: "add-product",
    title: "Add product or part",
    subtitle: "Name, SKU, price & stock level",
    href: "/inventory/new",
    icon: "shopping_bag",
    tone: "resolved",
    money: true,
  },
  {
    id: "purchase-orders",
    title: "Purchase orders",
    subtitle: "Order parts & receive deliveries",
    href: "/inventory/purchase-orders",
    icon: "truck",
    tone: "waiting",
    ownerOnly: true,
  },
  {
    id: "suppliers",
    title: "Suppliers",
    subtitle: "Parts vendors & order contacts",
    href: "/inventory/vendors",
    icon: "users",
    tone: "neutral",
    ownerOnly: true,
  },
  {
    id: "import-stock",
    title: "Import stock",
    subtitle: "Upload from CSV or Excel",
    href: "/inventory/import",
    icon: "file_text",
    tone: "neutral",
    ownerOnly: true,
  },
];

const SHOP_CARDS: readonly CounterCardDef[] = [
  {
    id: "money-hub",
    title: "Invoices & quotes",
    subtitle: "Billing, balances & estimates",
    href: "/counter/invoices",
    icon: "receipt",
    tone: "waiting",
    alertMetric: "unpaid",
    alertSuffix: "unpaid",
    money: true,
  },
  {
    id: "reports",
    title: "Reports",
    subtitle: "Shop performance & turnaround",
    href: "/reports",
    icon: "bar_chart",
    tone: "new",
  },
  {
    id: "time-clock",
    title: "Time clock",
    subtitle: "Staff shift clock-in & hours",
    href: "/time-clock",
    icon: "clock",
    tone: "neutral",
  },
  {
    id: "waiting-display",
    title: "Waiting-room TV",
    subtitle: "Live customer status display",
    href: "/display",
    icon: "monitor",
    tone: "ready",
    requiresModule: "waiting_room_tv",
  },
  {
    id: "customer-portal",
    title: "Customer portal",
    subtitle: "Online repair status & quote approval",
    href: "/settings?tab=connect",
    icon: "shield_check",
    tone: "resolved",
    ownerOnly: true,
    requiresModule: "customer_portal",
  },
  {
    id: "marketing",
    title: "Marketing",
    subtitle: "Customer follow-ups & campaigns",
    href: "/marketing",
    icon: "megaphone",
    tone: "in-progress",
  },
  {
    id: "more-tools",
    title: "More tools",
    subtitle: "Everything else in one place",
    href: "/counter/tools",
    icon: "grid",
    tone: "neutral",
  },
];

export function TailoredCounter({
  role,
  firstName,
  initialTab,
  metrics,
  attention,
  todayStrip,
}: {
  role: string;
  firstName: string;
  initialTab: string;
  metrics: CounterMetrics;
  attention: AttentionItem[];
  /** Server-rendered TodayStrip (already null for TECH). */
  todayStrip: React.ReactNode;
}) {
  const ctx = useShopProfile();
  const canSeeMoney = role !== "TECH";
  const isOwner = role === "OWNER";

  const preset = ctx?.preset;
  const enabledModules = ctx?.profile.enabledModules;

  const allowedCard = (card: CounterCardDef) => {
    if (card.money && !canSeeMoney) return false;
    if (card.ownerOnly && !isOwner) return false;
    if (card.requiresModule && enabledModules && enabledModules[card.requiresModule] === false) {
      return false;
    }
    return true;
  };

  // Pick secondary action respecting TECH role privacy AND toggled workspace modules.
  const secondaryAction = React.useMemo(() => {
    if (!preset) return null;
    const candidate = preset.secondaryAction;
    const blockedByRole = Boolean(candidate.money && !canSeeMoney);
    const blockedByModule = Boolean(
      candidate.requiresModule &&
        enabledModules &&
        enabledModules[candidate.requiresModule] === false,
    );
    if (!blockedByRole && !blockedByModule) return candidate;

    const fb = preset.fallbackSecondaryAction;
    if (fb.money && !canSeeMoney) return null;
    return fb;
  }, [preset, canSeeMoney, enabledModules]);

  const counterCards = React.useMemo(() => {
    const base = preset?.counterCards ?? [];
    const filtered = base.filter(allowedCard);
    const hasHref = (prefix: string) =>
      filtered.some(
        (c) =>
          c.href === prefix ||
          c.href.startsWith(`${prefix}?`) ||
          c.href.startsWith(`${prefix}/`),
      );
    const extraOn = (id: "counter_pos" | "quotes_estimates" | "appointments" | "parts_stock" | "waiting_room_tv") =>
      Boolean(enabledModules?.[id] && preset && !preset.defaultModules[id]);

    // Surface optional modules explicitly toggled ON above the preset's defaults.
    if (canSeeMoney && extraOn("counter_pos") && !hasHref("/pos")) {
      filtered.push({
        id: "enabled-pos",
        title: "Counter POS",
        subtitle: "Quick walk-in checkout",
        href: "/pos",
        icon: "shopping_bag",
        tone: "resolved",
        money: true,
      });
    }
    if (canSeeMoney && extraOn("quotes_estimates") && !hasHref("/estimates")) {
      filtered.push({
        id: "enabled-quotes",
        title: "Quotes & estimates",
        subtitle: "Send estimates for approval",
        href: "/estimates",
        icon: "file_text",
        tone: "waiting",
        alertMetric: "pendingEstimates",
        alertSuffix: "open",
        money: true,
      });
    }
    if (extraOn("appointments") && !hasHref("/appointments")) {
      filtered.push({
        id: "enabled-appointments",
        title: "Appointments",
        subtitle: "Scheduled drop-offs & slots",
        href: "/appointments",
        icon: "calendar",
        tone: "new",
        metric: "booked",
        metricSuffix: "today",
      });
    }
    if (extraOn("parts_stock") && !hasHref("/inventory")) {
      filtered.push({
        id: "enabled-parts",
        title: "Parts stock",
        subtitle: "Track parts & low-stock alerts",
        href: "/inventory",
        icon: "package",
        tone: "in-progress",
        alertMetric: "low",
        alertSuffix: "low",
      });
    }
    if (extraOn("waiting_room_tv") && !hasHref("/display")) {
      filtered.push({
        id: "enabled-display",
        title: "Waiting-room TV",
        subtitle: "Live status board for lobby screens",
        href: "/display",
        icon: "monitor",
        tone: "ready",
      });
    }
    return filtered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, canSeeMoney, isOwner, enabledModules]);

  const statusPills = React.useMemo(() => {
    if (!preset) return [];
    return preset.statusPills.filter((pill) => {
      if (pill.money && !canSeeMoney) return false;
      if (
        pill.requiresModule &&
        enabledModules &&
        enabledModules[pill.requiresModule] === false
      ) {
        return false;
      }
      return true;
    });
  }, [preset, canSeeMoney, enabledModules]);

  const renderGrid = (cards: readonly CounterCardDef[], prefetch = false) => (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {cards.filter(allowedCard).map((card) => (
        <li key={card.id}>
          <CounterActionCard card={card} metrics={metrics} prefetch={prefetch} />
        </li>
      ))}
    </ul>
  );

  const tabs: HomeTab[] = [
    {
      key: "counter",
      label: "Counter",
      short: "Counter",
      icon: <Store className="size-5" />,
      content: renderGrid(counterCards, true),
    },
    {
      key: "stock",
      label: "Stock & purchasing",
      short: "Stock",
      icon: <Boxes className="size-5" />,
      content: renderGrid(STOCK_CARDS),
    },
    {
      key: "shop",
      label: "Shop management",
      short: "Shop",
      icon: <LayoutGrid className="size-5" />,
      content: renderGrid(SHOP_CARDS),
    },
  ];

  const primaryAction = preset?.primaryAction ?? {
    label: "New repair",
    shortSubtitle: "Check in",
    subtitle: "Check in a device",
    href: "/tickets/new",
    icon: "wrench" as const,
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 pb-4">
      {/* Dismissible Setup Progress Bar — Owners ONLY (never shown to TECH) */}
      <SetupProgressBar role={role} />

      <div className="grid gap-4 lg:grid-cols-[18.5rem_minmax(0,1fr)] lg:gap-5">
        {/* Left rail column: Greeting + tailored primary actions + Needs you */}
        <aside className="flex min-w-0 flex-col gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] font-bold leading-8 tracking-tight text-foreground sm:text-[26px]">
                {firstName ? `Hello, ${firstName}` : ctx?.displayShopName || "Counter"}
              </h1>
            </div>
            {preset ? (
              <p className="mt-1 text-[14px] leading-snug text-muted-foreground" data-shop-type-subtitle="true">
                {canSeeMoney ? preset.counterSubtitle : preset.techCounterSubtitle}
              </p>
            ) : null}
          </div>

          {/* Tailored primary & secondary start actions */}
          <div className={cn("grid gap-2.5 lg:grid-cols-1", secondaryAction ? "grid-cols-2" : "grid-cols-1")}>
            <Link
              href={primaryAction.href}
              className={cn(
                "relative flex min-h-24 flex-col justify-between gap-2.5 rounded-xl bg-accent p-4 text-accent-foreground lg:min-h-20 lg:flex-row lg:items-center lg:justify-start lg:gap-3.5",
                "transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              )}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent-foreground/12">
                <CardGlyph icon={primaryAction.icon} className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-[17px] font-semibold leading-tight">
                  {primaryAction.label}
                </span>
                <span className="mt-0.5 block text-[13px] opacity-80">
                  <span className="lg:hidden">{primaryAction.shortSubtitle}</span>
                  <span className="hidden lg:inline">{primaryAction.subtitle}</span>
                </span>
              </span>
              <LinkPending />
            </Link>

            {secondaryAction ? (
              <Link
                href={secondaryAction.href}
                className={cn(
                  "relative flex min-h-24 flex-col justify-between gap-2.5 rounded-xl border border-border-strong bg-surface p-4 text-foreground lg:min-h-20 lg:flex-row lg:items-center lg:justify-start lg:gap-3.5",
                  "transition-[background-color,border-color,transform] duration-150 hover:border-accent hover:bg-surface-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                )}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface-hover text-foreground">
                  <CardGlyph icon={secondaryAction.icon} className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold leading-tight">
                    {secondaryAction.label}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted-foreground">
                    <span className="lg:hidden">{secondaryAction.shortSubtitle}</span>
                    <span className="hidden lg:inline">{secondaryAction.subtitle}</span>
                  </span>
                </span>
                <LinkPending />
              </Link>
            ) : null}
          </div>

          <AttentionList items={attention} />
          <SettingsLink className="mt-auto hidden lg:flex" />
        </aside>

        {/* Right main workspace column */}
        <div className="flex min-w-0 flex-col gap-4">
          {/* Server-rendered TodayStrip (renders null for TECH — zero financial data) */}
          {todayStrip}

          {/* Shop-type tailored status pill strip */}
          {statusPills.length > 0 ? (
            <div
              aria-label="Shop queue snapshot"
              data-status-strip="true"
              className="flex flex-wrap items-center gap-2"
            >
              {statusPills.map((pill) => (
                <Link
                  key={pill.id}
                  href={pill.href}
                  data-touch-control
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13.5px] font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn("size-2 shrink-0 rounded-full", toneDotClasses(pill.tone))}
                    aria-hidden
                  />
                  <span className="text-muted-foreground">{pill.label}</span>
                  <span className="rf-num font-bold text-foreground">
                    {metrics[pill.metric]}
                  </span>
                </Link>
              ))}
            </div>
          ) : null}

          <HomeTabs tabs={tabs} initial={initialTab} />
        </div>
      </div>

      <SettingsLink className="lg:hidden" />
    </div>
  );
}
