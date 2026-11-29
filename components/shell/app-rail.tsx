/**
 * Which navigation row an address belongs to. The rows themselves live in
 * AppSidebar (app-sidebar.tsx); this stays here so it can be tested on its own.
 */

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
