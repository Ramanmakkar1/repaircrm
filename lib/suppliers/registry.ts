/**
 * The suppliers a shop can connect, and what each one really offers.
 *
 * Pure (no db, no next/*): the Settings screens render these words directly.
 *
 * ---------------------------------------------------------------------------
 * WHAT IS TRUE TODAY (researched 2026-12-14)
 * ---------------------------------------------------------------------------
 * MobileSentrix   Says "Yes, we do have an API", partnered with RepairDesk and
 *                 MyRepairApp (mobilesentrix.com/faq). No public documentation
 *                 and no self-serve keys: the "API Consumer" page sits behind a
 *                 customer login. Third-party code shows a Magento-1 style REST
 *                 API under /api/rest/* signed with OAuth 1.0a plus a private
 *                 `ms-token` header. No order-creation endpoint has ever been
 *                 shown publicly, so orders go by email. No public price feed.
 * Injured Gadgets No public API, feed or developer page. Integrations exist
 *                 only as partner deals (RepairDesk, MyRepairApp). So: price
 *                 list import plus email orders.
 * Any supplier    A price list (CSV/TSV/Excel upload, or a CSV URL) plus email
 *                 orders. Works for every supplier that can send a spreadsheet.
 * ---------------------------------------------------------------------------
 */

import type { SupplierDriverId } from "./types";

export type SupplierPreset = {
  id: SupplierDriverId;
  label: string;
  /** The vendor name a preset creates or reuses. Null: the shop names it. */
  vendorName: string | null;
  website: string | null;
  /** One line under the name on the Settings card. */
  summary: string;
  /** What this connection can do, in words. */
  offers: string[];
  /** What the owner has to get from the supplier first. */
  credentialsHelp: string;
  /** The API section is shown (MobileSentrix only). */
  hasApi: boolean;
};

export const SUPPLIER_PRESETS: readonly SupplierPreset[] = [
  {
    id: "mobilesentrix",
    label: "MobileSentrix",
    vendorName: "MobileSentrix",
    website: "https://www.mobilesentrix.com",
    summary: "Search parts live with approved API access, or from their price list.",
    offers: [
      "Live search with price and stock once MobileSentrix approves API access",
      "Price list import (upload their export or a CSV link)",
      "Purchase orders emailed as PDF and CSV",
    ],
    credentialsHelp:
      "MobileSentrix gives API access on request only. Ask your MobileSentrix account manager for API consumer credentials (consumer key and secret, access token and secret) and the private ms-token header value. Until then, upload their price list.",
    hasApi: true,
  },
  {
    id: "injuredgadgets",
    label: "Injured Gadgets",
    vendorName: "Injured Gadgets",
    website: "https://www.injuredgadgets.com",
    summary: "Price list import and emailed purchase orders.",
    offers: [
      "Price list import (upload a spreadsheet or a CSV link)",
      "Purchase orders emailed as PDF and CSV",
    ],
    credentialsHelp:
      "Injured Gadgets publishes no API or feed. Ask your Injured Gadgets rep for a price list spreadsheet (or a CSV link that stays up to date) and the email address orders should go to.",
    hasApi: false,
  },
  {
    id: "generic",
    label: "Any other supplier",
    vendorName: null,
    website: null,
    summary: "Any supplier that can send a price list or take orders by email.",
    offers: [
      "Price list import (upload a spreadsheet or a CSV link)",
      "Purchase orders emailed as PDF and CSV",
    ],
    credentialsHelp:
      "Ask the supplier for a price list with a part number, a name and your price in it, and the email address orders should go to.",
    hasApi: false,
  },
];

export function isDriverId(value: unknown): value is SupplierDriverId {
  return SUPPLIER_PRESETS.some((preset) => preset.id === value);
}

export function presetFor(id: string): SupplierPreset {
  return SUPPLIER_PRESETS.find((preset) => preset.id === id) ?? SUPPLIER_PRESETS[2];
}

/** The two MobileSentrix stores whose API keys work. The EU store rejects them. */
export const MOBILESENTRIX_BASE: Record<"us" | "ca", string> = {
  us: "https://www.mobilesentrix.com",
  ca: "https://www.mobilesentrix.ca",
};
