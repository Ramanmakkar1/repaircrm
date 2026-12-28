import { Home, Inbox, LayoutGrid, RefreshCw, Sparkles, Truck, Wrench } from "lucide-react";
import { ICONS, type LucideIcon } from "@/components/ui/icons";
import {
  getShopTypePreset,
  type CoreNavDef,
  type EnabledModules,
  type ShopTypeId,
} from "@/lib/shop-profile-ui";

/**
 * The app's navigation data (AppSidebar, the phone tab bar, the More tools
 * hub), named the same way as Home and the Back button (Stock, not Inventory;
 * Enquiries, not Leads). Pure data so it can be tested on its own.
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
  /** Other areas that light this item ("/invoices" and "/estimates" light POS). */
  also?: readonly string[];
  /** The "Needs you" number shown on the row (components/counter/attention.ts). */
  count?: "replies";
};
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
  { label: "POS", href: "/pos", icon: ICONS.pos, money: true },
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
    // POS is on by default for every shop type; an owner who turns it off gets Quotes in its slot (or Invoices if Quotes is also off).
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

    // A preset whose 4th slot is Quotes (none today): with Quotes off, swap it to POS if the till is on, otherwise Invoices.
    if (
      item.href === "/estimates" &&
      enabledModules &&
      enabledModules.quotes_estimates === false
    ) {
      if (role !== "TECH") {
        if (enabledModules.counter_pos === true) {
          core.push({
            label: "POS",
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

    // If Stock is turned off, swap the 5th core slot to Appointments (or Enquiries).
    if (
      item.href === "/inventory" &&
      enabledModules &&
      enabledModules.parts_stock === false
    ) {
      const hasAppointments = core.some((c) => c.href === "/appointments");
      if (enabledModules.appointments !== false && !hasAppointments) {
        core.push({
          label: "Appointments",
          shortLabel: "Appointments",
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
          shortLabel: "Appointments",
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

/**
 * The rail: Home first (the register-style Home page at /counter, with its
 * start buttons, Needs you and the tile tabs), then the counter's own places
 * in the order a counter uses them.
 *
 * Built from `tailoredRail` (so a shop type's names, its switched-off modules
 * and the technician's money filter all still apply), then reshaped: Sell
 * (POS) leads the places where the shop sells at the counter, Reports always
 * has a place, and "More" is the way to every other tool.
 */
export function tillRail(
  role: string,
  shopType: ShopTypeId = "phone_tablet",
  enabledModules?: Partial<EnabledModules>,
): { items: RailItem[]; settings: RailItem } {
  const { core, more, settings } = tailoredRail(role, shopType, enabledModules);
  // POS no longer borrows Invoices and Quotes: those screens are opened from
  // More, so More is what lights on them (the same on the rail and the phone).
  const places = core
    .filter((item) => item.href !== "/counter")
    .map((item) => (item.href === "/pos" ? { ...item, also: (item.also ?? []).filter((href) => href !== "/invoices" && href !== "/estimates") } : item));
  const sell = places.find((item) => item.href === "/pos");
  const items: RailItem[] = [
    HOME_ITEM,
    ...(sell ? [sell, ...places.filter((item) => item !== sell)] : places),
  ];
  // After Customers, so the phone bar keeps its first three places; a phone opens it from Home or More.
  const customers = items.findIndex((item) => item.href === "/customers");
  items.splice(customers < 0 ? items.length : customers + 1, 0, INBOX_ITEM);
  if (!items.some((item) => item.href === "/reports")) {
    items.push({ label: "Reports", href: "/reports", icon: ICONS.reports });
  }
  // Every tool in the More hub lights More while it is open (/dashboard,
  // /invoices, /estimates…), unless a rail place owns or carries it already.
  const placed = new Set(items.flatMap((item) => [item.href, ...(item.also ?? [])]));
  const carried = more.map((item) => item.href.split("?")[0]).filter((href) => href !== "/settings" && !placed.has(href));
  items.push({ label: "More", href: "/counter/tools", icon: LayoutGrid, also: [...new Set(carried)] });
  return { items, settings };
}

/** Home: the register-style Home page. Every signed-in person starts here. */
export const HOME_ITEM: RailItem = { label: "Home", href: "/counter", icon: Home };

/** Inbox: every customer's texts and emails, with how many are waiting for a reply. */
export const INBOX_ITEM: RailItem = { label: "Inbox", href: "/inbox", icon: Inbox, count: "replies" };
