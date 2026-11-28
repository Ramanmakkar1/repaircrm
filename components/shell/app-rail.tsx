"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AudioLines,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { setRailCollapsedAction } from "@/app/(app)/prefs-actions";
import { OPEN_SHOP_ASSISTANT } from "@/components/assistant/assistant-events";
import { countLabel } from "@/components/counter/attention";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { cn } from "@/components/ui/cn";
import type { LucideIcon } from "@/components/ui/icons";
import { useAttention } from "./attention-provider";
import { activeCoreHref, tailoredRail } from "./rail-items";

/** A route owns the rail row for itself and everything nested beneath it. */
function isUnder(path: string, href: string) {
  const cleanHref = href.split("?")[0];
  return path === cleanHref || path.startsWith(`${cleanHref}/`);
}

/**
 * The most specific rail row for this address, so /invoices/recurring lights
 * Recurring, not Invoices too. Query-scoped items (e.g. /settings?tab=integrations)
 * never hijack a plain base route like /settings or /settings?tab=shop.
 */
export function railCurrent(
  items: readonly { href: string }[],
  path: string,
  search?: string,
): string | null {
  const activeParams = search ? new URLSearchParams(search) : null;
  let best: string | null = null;
  let bestScore = -1;

  for (const item of items) {
    const [cleanHref, queryPart] = item.href.split("?");
    if (!isUnder(path, cleanHref)) continue;

    if (queryPart) {
      // Query-scoped links only match when the exact route & query params match.
      if (path !== cleanHref || !activeParams) continue;
      const itemParams = new URLSearchParams(queryPart);
      let allMatch = true;
      for (const [k, v] of itemParams.entries()) {
        if (activeParams.get(k) !== v) {
          allMatch = false;
          break;
        }
      }
      if (!allMatch) continue;
      const score = cleanHref.length * 10 + 5;
      if (score > bestScore) {
        best = item.href;
        bestScore = score;
      }
      continue;
    }

    const score = cleanHref.length * 10;
    if (score > bestScore) {
      best = item.href;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Easy mode from `lg` up: five crisp everyday destinations tailored to the
 * active shop type, plus Ask. Below `lg` the mobile bar takes over.
 */
export function SlimRail({ role }: { role: string }) {
  const path = usePathname();
  const attention = useAttention();
  const profileCtx = useShopProfile();
  const total = attention?.total ?? 0;

  const tailored = tailoredRail(
    role,
    profileCtx?.profile.shopType ?? "phone_tablet",
    profileCtx?.profile.enabledModules,
  );
  // One rule for the rail and the tab bar: /invoices lights Sell, /appointments lights Repairs.
  const current = activeCoreHref(tailored.core, path);

  const items = tailored.core.map((item) => ({
    label: item.shortLabel ?? item.label,
    href: item.href,
    Icon: item.icon,
    active: item.href === current,
    badge: item.href === "/counter" && total > 0 ? total : 0,
  }));

  return (
    <nav aria-label="App navigation" className="hidden w-24 shrink-0 flex-col gap-1 border-r border-border bg-surface px-2 pb-3 pt-[max(.75rem,env(safe-area-inset-top))] lg:flex print:hidden">
      {items.map(({ label, href, Icon, active, badge }) => (
        <Link
          key={href}
          href={href}
          // No data-touch-control: its 48px floor would override the 64px row.
          aria-current={active ? "page" : undefined}
          aria-label={badge ? `${label}, ${countLabel(badge)} need you` : undefined}
          className={cn(
            "relative flex h-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[12.5px] font-semibold leading-tight transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
          )}
        >
          <span className="relative">
            <Icon className="size-6" strokeWidth={active ? 2.5 : 2} aria-hidden />
            {badge ? <span aria-hidden className="absolute -right-3.5 -top-2 min-w-5 rounded-full bg-destructive px-1 py-px text-center text-[12px] font-bold leading-4 tabular-nums text-destructive-foreground">{countLabel(badge)}</span> : null}
          </span>
          <span className="truncate max-w-full">{label}</span>
        </Link>
      ))}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT))}
        aria-haspopup="dialog"
        className="mt-auto flex h-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl text-[12.5px] font-semibold text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AudioLines className="size-6" aria-hidden />
        Ask
      </button>
    </nav>
  );
}

/**
 * Full view from `md` up: uncluttered sidebar showing ONLY the 5 core everyday
 * items tailored to the active shopType at top level, with secondary/advanced
 * features neatly grouped inside a collapsible "More tools" section.
 */
export function GroupedRail({ role, collapsed }: { role: string; collapsed: boolean }) {
  const path = usePathname();
  const profileCtx = useShopProfile();
  const { core, more, settings } = tailoredRail(
    role,
    profileCtx?.profile.shopType ?? "phone_tablet",
    profileCtx?.profile.enabledModules,
  );

  const all = [...core, ...more, settings];
  const current = railCurrent(all, path);
  const activeInsideMore = more.some((item) => item.href === current);

  const [moreToggle, setMoreToggle] = React.useState<{ path: string; open: boolean } | null>(null);
  const moreOpen = moreToggle?.path === path ? moreToggle.open : activeInsideMore;

  // Single label span: visible from lg (iPad landscape) when expanded, sr-only otherwise (no duplicated text).
  const labelClass = collapsed ? "sr-only" : "sr-only lg:not-sr-only truncate";
  const showLabels = !collapsed;

  return (
    <nav
      aria-label="All areas"
      className={cn(
        "hidden w-[68px] shrink-0 flex-col overflow-y-auto border-r border-border bg-sidebar-bg px-2 pb-2 pt-[max(.75rem,env(safe-area-inset-top))] md:flex print:hidden",
        showLabels && "lg:w-60 lg:px-2.5",
      )}
    >
      <div className="flex flex-1 flex-col gap-3">
        {/* 5 core everyday items */}
        <div className="flex flex-col gap-0.5">
          {profileCtx ? (
            <p className={cn("px-3 pb-1 text-[11.5px] font-semibold uppercase tracking-wider text-faint-foreground", collapsed ? "hidden" : "hidden lg:block")}>
              {profileCtx.preset.shortName}
            </p>
          ) : null}
          {core.map((item) => (
            <RailRow
              key={item.href}
              href={item.href}
              label={item.label}
              Icon={item.icon}
              active={
                item.href === "/counter"
                  ? path === "/counter" || path.startsWith("/counter/")
                  : current === item.href
              }
              labelClass={labelClass}
              showLabels={showLabels}
            />
          ))}
        </div>

        {/* Collapsible "More tools" section for secondary & advanced features */}
        {more.length > 0 ? (
          <div className="flex flex-col gap-0.5 border-t border-border pt-3">
            {/*
              Icons only (an iPad in portrait, or a folded rail): a list of
              unlabeled icons is a guessing game on a touch screen, where
              tooltips never show. So "More tools" opens the More tools hub,
              where every tool has its name.
            */}
            <RailRow
              href="/counter/tools"
              label="More tools"
              Icon={FolderKanban}
              active={path === "/counter/tools"}
              labelClass="sr-only"
              showLabels={false}
              className={collapsed ? undefined : "lg:hidden"}
            />
            <button
              type="button"
              onClick={() => setMoreToggle({ path, open: !moreOpen })}
              aria-expanded={moreOpen}
              title="More tools"
              className={cn(
                collapsed ? "hidden" : "hidden lg:flex",
                "h-10 items-center justify-center gap-2.5 rounded-md text-[13.5px] font-medium text-muted-foreground transition-colors",
                "hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                showLabels && "lg:justify-between lg:px-3",
              )}
            >
              <span className="flex items-center gap-2.5">
                <FolderKanban className="size-[18px] shrink-0" aria-hidden />
                <span className={labelClass}>More tools</span>
              </span>
              <span className={cn("shrink-0", collapsed ? "hidden" : "hidden lg:inline")}>
                {moreOpen ? (
                  <ChevronDown className="size-4" aria-hidden />
                ) : (
                  <ChevronRight className="size-4" aria-hidden />
                )}
              </span>
            </button>

            {moreOpen ? (
              <div className={cn("mt-0.5 flex-col gap-0.5", collapsed ? "hidden" : "hidden lg:flex")}>
                {more.map((item) => (
                  <RailRow
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    Icon={item.icon}
                    active={current === item.href}
                    labelClass={labelClass}
                    showLabels={showLabels}
                    subtle
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Settings stays quietly separated */}
        <div className="mt-auto border-t border-border pt-2">
          <RailRow
            href={settings.href}
            label={settings.label}
            Icon={settings.icon}
            active={current === settings.href}
            labelClass={labelClass}
            showLabels={showLabels}
          />
        </div>
      </div>
      <CollapseToggle collapsed={collapsed} />
    </nav>
  );
}

function RailRow({
  href,
  label,
  Icon,
  active,
  labelClass,
  showLabels,
  subtle = false,
  className,
}: {
  href: string;
  label: string;
  Icon: LucideIcon;
  active: boolean;
  labelClass: string;
  showLabels: boolean;
  subtle?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      data-touch-control
      aria-current={active ? "page" : undefined}
      title={label}
      className={cn(
        "flex items-center justify-center gap-2.5 rounded-md transition-colors",
        subtle ? "h-9 text-[13px]" : "h-10 text-[13.5px]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        showLabels && (subtle ? "lg:justify-start lg:pl-4 lg:pr-2" : "lg:justify-start lg:pl-3 lg:pr-2"),
        active
          ? "bg-accent font-semibold text-accent-foreground"
          : subtle
            ? "font-medium text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            : "font-medium text-foreground hover:bg-surface-hover",
        className,
      )}
    >
      <Icon className={cn("size-[18px] shrink-0", !active && "text-muted-foreground")} aria-hidden />
      <span className={labelClass}>{label}</span>
    </Link>
  );
}

/** Fold the named rail to icons (from lg, where it has names). Remembered per device. */
function CollapseToggle({ collapsed }: { collapsed: boolean }) {
  const [pending, start] = React.useTransition();
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? "Show names" : "Icons only";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => void setRailCollapsedAction(!collapsed))}
      title={label}
      className={cn(
        "mt-2 hidden h-9 items-center justify-center gap-2 rounded-md border-t border-border pt-1 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground lg:flex",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60",
        !collapsed && "lg:justify-start lg:px-3",
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className={collapsed ? "sr-only" : undefined}>{label}</span>
    </button>
  );
}

