import { PackageCheck, UserPlus, UserSearch, Wrench, type LucideIcon } from "lucide-react";
import { canSeeMoney, isMoneyHref } from "@/lib/money-access";
import { HOME_ART } from "./home-art";

/**
 * Home's three tabs of picture tiles, as data: grouped the way the shop thinks
 * (the counter, the stock room, the office). Every tile has a picture, a plain
 * name and one line of live detail. Nothing is removed: the long tail lives
 * under "More tools".
 *
 * Pure, so the role rules and "no two tiles share a picture" can be tested
 * without a database.
 */

export type HomeTileDef = {
  href: string;
  title: string;
  detail?: string;
  picture: string;
  /** Count to flag, with its word ("2 ready"), so it never relies on colour alone. */
  alert?: string;
  /** An icon that says it better than the picture's own. */
  icon?: LucideIcon;
  /** Money: hidden from a technician. */
  money?: boolean;
  /** Owner only (buying, suppliers, imports). */
  ownerOnly?: boolean;
  prefetch?: boolean;
};

export type HomeCounts = { open: number; ready: number; unpaid: number; low: number; booked: number };

export type HomeTileGroups = { counter: HomeTileDef[]; stock: HomeTileDef[]; shop: HomeTileDef[] };

export function homeTiles({ open, ready, unpaid, low, booked }: HomeCounts): HomeTileGroups {
  return {
    counter: [
      { href: "/tickets", title: "Repairs", detail: `${open} open · ${ready} ready`, picture: HOME_ART.repairs, icon: Wrench },
      { href: "/tickets?status=Ready%20for%20Pickup", title: "Pickup & pay", detail: "Hand a device back", picture: HOME_ART.pickup, icon: PackageCheck, alert: ready ? `${ready} ready` : undefined },
      { href: "/invoices?status=unpaid", title: "Take payment", detail: unpaid ? `${unpaid} unpaid` : "Collect what's owed", picture: HOME_ART.payment, money: true },
      { href: "/customers/new", title: "Add customer", detail: "Name or phone", picture: HOME_ART.addCustomer, icon: UserPlus, prefetch: false },
      { href: "/customers", title: "Find customer", detail: "Search name or phone", picture: HOME_ART.findCustomer, icon: UserSearch },
      { href: "/appointments", title: "Appointments", detail: booked ? `${booked} booked today` : "Book or check today", picture: HOME_ART.appointments },
    ],
    stock: [
      { href: "/inventory", title: "View & add stock", detail: "Find an item, tap +", picture: HOME_ART.stock },
      { href: "/inventory?filter=low", title: "Low stock", detail: low ? `${low} running low` : "Nothing running low", picture: HOME_ART.lowStock, alert: low ? `${low} low` : undefined },
      { href: "/inventory/new", title: "Add product", detail: "Name, price, quantity", picture: HOME_ART.addProduct, money: true },
      { href: "/inventory/purchase-orders", title: "Purchase orders", detail: "Order parts, receive deliveries", picture: HOME_ART.purchaseOrders, ownerOnly: true },
      { href: "/inventory/vendors", title: "Suppliers", detail: "Where you buy parts", picture: HOME_ART.suppliers, ownerOnly: true },
      { href: "/inventory/import", title: "Import stock", detail: "From Excel or CSV", picture: HOME_ART.importStock, ownerOnly: true },
    ],
    shop: [
      { href: "/counter/invoices", title: "Money", detail: unpaid ? `${unpaid} unpaid invoices` : "Invoices & quotes", picture: HOME_ART.money, money: true },
      { href: "/reports", title: "Reports", detail: "How the shop is doing", picture: HOME_ART.reports },
      { href: "/time-clock", title: "Time clock", detail: "Clock in or out", picture: HOME_ART.timeClock },
      { href: "/display", title: "Shop display", detail: "The customer screen", picture: HOME_ART.display },
      { href: "/marketing", title: "Marketing", detail: "Messages to customers", picture: HOME_ART.marketing },
      { href: "/counter/tools", title: "More", detail: "Everything else", picture: HOME_ART.tools },
    ],
  };
}

/** May this role see the tile? A technician gets no money; buying and imports are the owner's. */
export function tileAllowed(tile: Pick<HomeTileDef, "href" | "money" | "ownerOnly">, role: string): boolean {
  // isMoneyHref is the safety net: a money page stays hidden even if its flag was forgotten.
  const money = tile.money || isMoneyHref(tile.href) || tile.href === "/counter/invoices";
  return (!money || canSeeMoney(role)) && (!tile.ownerOnly || role === "OWNER");
}
