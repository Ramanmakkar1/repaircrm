import { Home, RefreshCw, Sparkles, Truck, Wrench } from "lucide-react";
import { ICONS, type LucideIcon } from "@/components/ui/icons";
import {
  getShopTypePreset,
  type CoreNavDef,
  type EnabledModules,
  type ShopTypeId,
} from "@/lib/shop-profile-ui";

/**
 * Full view's rail: every area of the shop in four groups, named the same way
 * as Home, the hubs and the Back button (Stock, not Inventory; Enquiries, not
 * Leads; Recurring invoices). Pure data so it can be tested on its own.
 */
export type RailChild = { label: string; href: string; ownerOnly?: boolean; money?: boolean };
export type RailItem = {
  label: string;
  shortLabel?: string;
  href: string;
  icon: LucideIcon;
  money?: boolean;
  ownerOnly?: boolean;
  children?: RailChild[];
  /** Other areas that light this item ("/invoices" and "/estimates" light Sell). */
  also?: readonly string[];
};
export type RailGroup = { label: string; items: RailItem[] };

const GROUPS: RailGroup[] = [
  {
    label: "Counter",
    items: [
      { label: "Repairs", href: "/tickets", icon: ICONS.ticket },
      { label: "Appointments", href: "/appointments", icon: ICONS.appointment },
      { label: "Customers", href: "/customers", icon: ICONS.customer, children: [{ label: "Import customers", href: "/customers/import", ownerOnly: true }] },
      { label: "Enquiries", href: "/leads", icon: ICONS.lead },
    ],
  },
  {
    label: "Sales & payments",
    items: [
      { label: "Sell", href: "/pos", icon: ICONS.pos, money: true, children: [{ label: "Cash drawers", href: "/pos/drawers", ownerOnly: true }] },
      { label: "Invoices", href: "/invoices", icon: ICONS.invoice, money: true, children: [{ label: "Recurring invoices", href: "/invoices/recurring" }] },
      { label: "Estimates", href: "/estimates", icon: ICONS.estimate, money: true },
    ],
  },
  {
    label: "Stock & purchasing",
    items: [
      {
        label: "Stock",
        href: "/inventory",
        icon: ICONS.inventory,
        children: [
          { label: "Purchase orders", href: "/inventory/purchase-orders", ownerOnly: true },
          { label: "Suppliers", href: "/inventory/vendors", ownerOnly: true },
          { label: "Import stock", href: "/inventory/import", ownerOnly: true },
        ],
      },
    ],
  },
  {
    label: "Shop management",
    items: [
      { label: "Shop overview", href: "/dashboard", icon: ICONS.dashboard },
      { label: "Reports", href: "/reports", icon: ICONS.reports },
      { label: "Time clock", href: "/time-clock", icon: ICONS.timeClock },
      { label: "Marketing", href: "/marketing", icon: ICONS.marketing },
      { label: "Shop display", href: "/display", icon: ICONS.display },
      { label: "Settings", href: "/settings", icon: ICONS.settings },
    ],
  },
];

/** The rail for one person: no money areas for a technician, owner-only pages for owners. */
export function railGroups(role: string): RailGroup[] {
  const allowed = (row: { money?: boolean; ownerOnly?: boolean }) => (!row.money || role !== "TECH") && (!row.ownerOnly || role === "OWNER");
  return GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(allowed).map((item) => ({ ...item, children: item.children?.filter(allowed) })),
  })).filter((group) => group.items.length > 0);
}

function coreIcon(iconKey: CoreNavDef["iconKey"]): LucideIcon {
  switch (iconKey) {
    case "counter":
      return Home;
    case "repairs":
      return Wrench;
    case "customers":
      return ICONS.customer;
    case "sell":
      return ICONS.pos;
    case "estimates":
      return ICONS.estimate;
    case "appointments":
      return ICONS.appointment;
    case "stock":
      return ICONS.inventory;
  }
}

export interface TailoredRailData {
  /** Top-level 5 core everyday items tailored to the active shopType. */
  core: RailItem[];
  /** Secondary & advanced tools tucked neatly inside collapsible "More tools". */
  more: RailItem[];
  /** Settings always remains one tap away at the foot of the rail. */
  settings: RailItem;
}

const SECONDARY_TOOLS: RailItem[] = [
  { label: "Shop overview", href: "/dashboard", icon: ICONS.dashboard },
  { label: "Appointments", href: "/appointments", icon: ICONS.appointment },
  { label: "Enquiries", href: "/leads", icon: ICONS.lead },
  { label: "Sell", href: "/pos", icon: ICONS.pos, money: true },
  { label: "Invoices", href: "/invoices", icon: ICONS.invoice, money: true },
  { label: "Quotes", href: "/estimates", icon: ICONS.estimate, money: true },
  { label: "Recurring invoices", href: "/invoices/recurring", icon: RefreshCw, money: true },
  { label: "Purchase orders", href: "/inventory/purchase-orders", icon: Truck, ownerOnly: true },
  { label: "Suppliers", href: "/inventory/vendors", icon: ICONS.vendor, ownerOnly: true },
  { label: "Reports", href: "/reports", icon: ICONS.reports },
  { label: "Marketing", href: "/marketing", icon: ICONS.marketing },
  { label: "Shop display", href: "/display", icon: ICONS.display },
  { label: "Time clock", href: "/time-clock", icon: ICONS.timeClock },
  { label: "Accounting sync", href: "/settings?tab=integrations", icon: ICONS.integration, ownerOnly: true },
  { label: "AI settings", href: "/settings/assistant", icon: Sparkles },
];

/**
 * Which core item this address belongs to: an exact home (/tickets/123 is
 * Repairs) beats a borrowed one (/appointments is also under Repairs), and
 * anything else, Home's hubs included, is Home. Every screen lights exactly one.
 */
export function activeCoreHref(core: readonly Pick<RailItem, "href" | "also">[], path: string): string {
  const under = (href: string) => path === href || path.startsWith(`${href}/`);
  const own = core.find((item) => item.href !== "/counter" && under(item.href));
  if (own) return own.href;
  const borrowed = core.find((item) => item.href !== "/counter" && (item.also ?? []).some(under));
  return borrowed?.href ?? "/counter";
}

/**
 * Uncluttered sidebar model:
 * - Only the 5 core everyday items tailored to `shopType` at top level.
 * - Secondary / advanced tools grouped inside collapsible "More tools".
 * - Strict role privacy: TECH never receives any financial or owner-only links.
 */
export function tailoredRail(
  role: string,
  shopType: ShopTypeId = "phone_tablet",
  enabledModules?: Partial<EnabledModules>,
): TailoredRailData {
  const preset = getShopTypePreset(shopType);
  const allowed = (row: { money?: boolean; ownerOnly?: boolean }) =>
    (!row.money || role !== "TECH") && (!row.ownerOnly || role === "OWNER");

  const core: RailItem[] = [];
  for (const item of preset.coreNav) {
    // If POS is turned off for phone_tablet, swap the 4th core slot to Quotes (or Invoices if Quotes is also off).
    if (
      item.href === "/pos" &&
      enabledModules &&
      enabledModules.counter_pos === false
    ) {
      if (role !== "TECH") {
        if (enabledModules.quotes_estimates === false) {
          core.push({
            label: "Invoices",
            href: "/invoices",
            icon: ICONS.invoice,
            money: true,
            also: ["/estimates", "/pos"],
          });
        } else {
          core.push({
            label: "Quotes",
            href: "/estimates",
            icon: ICONS.estimate,
            money: true,
            also: ["/invoices", "/pos"],
          });
        }
      }
      continue;
    }

    // If Quotes & Estimates is turned off on bench/console/TV presets, swap the 4th core slot to Invoices (or Sales if POS was enabled).
    if (
      item.href === "/estimates" &&
      enabledModules &&
      enabledModules.quotes_estimates === false
    ) {
      if (role !== "TECH") {
        if (enabledModules.counter_pos === true) {
          core.push({
            label: "Sell",
            href: "/pos",
            icon: ICONS.pos,
            money: true,
            also: ["/invoices", "/estimates"],
          });
        } else {
          core.push({
            label: "Invoices",
            href: "/invoices",
            icon: ICONS.invoice,
            money: true,
            also: ["/estimates", "/pos"],
          });
        }
      }
      continue;
    }

    // If Parts Stock is turned off, swap the 5th core slot to Appointments (or Enquiries).
    if (
      item.href === "/inventory" &&
      enabledModules &&
      enabledModules.parts_stock === false
    ) {
      const hasAppointments = core.some((c) => c.href === "/appointments");
      if (enabledModules.appointments !== false && !hasAppointments) {
        core.push({
          label: "Appointments",
          shortLabel: "Booking",
          href: "/appointments",
          icon: ICONS.appointment,
        });
      } else {
        core.push({
          label: "Enquiries",
          shortLabel: "Enquiries",
          href: "/leads",
          icon: ICONS.lead,
        });
      }
      continue;
    }

    if (!allowed(item)) {
      // TECH never sees Sales/Quotes — keep their 5th slot focused on Appointments/Bench work.
      if (item.money && role === "TECH") {
        core.push({
          label: "Appointments",
          shortLabel: "Booking",
          href: "/appointments",
          icon: ICONS.appointment,
        });
      }
      continue;
    }

    core.push({
      label: item.label,
      shortLabel: item.shortLabel,
      href: item.href,
      icon: coreIcon(item.iconKey),
      money: item.money,
      also: item.also,
    });
  }

  const coreHrefs = new Set(core.map((item) => item.href));
  const more = SECONDARY_TOOLS.filter(
    (item) => allowed(item) && !coreHrefs.has(item.href),
  );

  return {
    core: core.slice(0, 5),
    more,
    settings: { label: "Settings", href: "/settings", icon: ICONS.settings },
  };
}
