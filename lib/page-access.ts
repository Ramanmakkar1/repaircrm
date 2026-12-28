import { canSeeMoney, isMoneyHref } from "@/lib/money-access";

/**
 * Which screens a role may open, for lists of links: search, commands, scans.
 * Pure, so the browser can ask too.
 *
 * The pages themselves are the lock (each checks the role on the server); this
 * keeps a list from offering a door that will not open, and lets the search
 * route drop a record before it is sent. tests/page-access.test.ts reads every
 * page's own guard and fails when this and the page disagree.
 */

const OWNER_PAGES = [
  "/inventory/vendors",
  "/inventory/purchase-orders",
  "/inventory/import",
  "/inventory/reorder",
  "/tickets/import",
  "/settings/integrations",
  "/setup",
];

/** Money screens that sit outside the money areas (lib/money-access.ts). */
const MONEY_PAGES = [/^\/inventory\/new$/, /^\/inventory\/[^/]+\/edit$/, /^\/customers\/import$/, /^\/customers\/[^/]+\/statement$/];

export function canOpen(role: string | null | undefined, href: string): boolean {
  if (role === "OWNER") return true;
  const path = href.split(/[?#]/)[0];
  if (OWNER_PAGES.some((root) => path === root || path.startsWith(`${root}/`))) return false;
  return canSeeMoney(role) || (!isMoneyHref(path) && !MONEY_PAGES.some((page) => page.test(path)));
}
