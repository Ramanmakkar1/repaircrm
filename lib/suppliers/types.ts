/**
 * Shared vocabulary for parts suppliers.
 *
 * Pure: imported by the drivers, the server actions and the client screens,
 * so this file must stay free of `db`, `next/*` and "use server".
 */

export type SupplierDriverId = "mobilesentrix" | "injuredgadgets" | "generic";

/** One part as a supplier describes it: catalogue row or live API answer. */
export type SupplierOffer = {
  supplierSku: string;
  name: string;
  brand: string | null;
  category: string | null;
  /** What the shop pays, in minor units. Null when the supplier did not say. */
  priceCents: number | null;
  /** Units on the supplier's shelf. Null when only in/out was given. */
  stockQty: number | null;
  inStock: boolean | null;
  upc: string | null;
  url: string | null;
  imageUrl: string | null;
};

/** The columns of a price list, by header name. `sku` and `name` are required. */
export type CatalogueMapping = {
  sku: string;
  name: string;
  price?: string;
  stock?: string;
  brand?: string;
  category?: string;
  upc?: string;
  url?: string;
  image?: string;
};

export type CatalogueField = keyof CatalogueMapping;

/**
 * Secrets, sealed with lib/suppliers/secrets.ts before they touch the
 * database. Never sent to the browser: the screens only learn which are set.
 */
export type SupplierCredentials = {
  /** A price-list URL. Often carries a token in its query string, so it is a secret. */
  feedUrl?: string;
  /** MobileSentrix API (OAuth 1.0a), issued by MobileSentrix on approval. */
  consumerKey?: string;
  consumerSecret?: string;
  accessToken?: string;
  accessTokenSecret?: string;
  /** MobileSentrix's extra `ms-token` header value. */
  msToken?: string;
};

export const CREDENTIAL_KEYS = [
  "feedUrl",
  "consumerKey",
  "consumerSecret",
  "accessToken",
  "accessTokenSecret",
  "msToken",
] as const satisfies readonly (keyof SupplierCredentials)[];

/** What lives in `SupplierConnection.settings`. Nothing secret. */
export type SupplierSettings = {
  /** Where purchase orders are emailed. Falls back to the vendor's email. */
  orderEmail?: string;
  mapping?: CatalogueMapping;
  /** MobileSentrix store: the US (.com) and Canadian (.ca) stores are separate accounts. */
  region?: "us" | "ca";
  lastImport?: {
    at: string;
    source: "upload" | "url";
    rows: number;
    imported: number;
    skipped: number;
  };
};

/** A purchase order, flattened for a supplier: what the email, PDF and CSV are built from. */
export type PurchaseOrderDoc = {
  number: number;
  createdAt: Date;
  expectedAt: Date | null;
  notes: string | null;
  shippingCents: number;
  shop: { name: string; phone: string | null; email: string | null; lines: string[] };
  vendor: { name: string; accountNumber: string | null };
  lines: { sku: string; description: string; quantity: number; unitCostCents: number }[];
};

export type EmailAttachment = {
  filename: string;
  contentType: string;
  content: Uint8Array | string;
};

export type OrderEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments: EmailAttachment[];
};

/**
 * How a driver hands an order over.
 *
 *   api    the supplier's system accepted it and gave back its own reference
 *   email  the driver built the message; the caller delivers it
 */
export type OrderOutcome =
  | { via: "api"; reference: string }
  | { via: "email"; message: Omit<OrderEmail, "to"> };

/** The catalogue a driver can fall back on, provided by the server (lib/suppliers/service.ts). */
export interface CatalogueStore {
  search(query: string, limit: number): Promise<SupplierOffer[]>;
  offers(skus: readonly string[]): Promise<SupplierOffer[]>;
}

export type DriverContext = {
  credentials: SupplierCredentials;
  settings: SupplierSettings;
  catalogue: CatalogueStore;
  /** Injected so tests never reach the network. */
  fetch: typeof fetch;
};

/** The result of reading a whole price list. */
export type CatalogueRead = {
  offers: SupplierOffer[];
  rows: number;
  skipped: { row: number; reason: string }[];
};

/**
 * The one interface every supplier implements.
 *
 *   searchParts     "screen" + "iphone 13" → offers, live when the supplier has an API
 *   getOffers       fresh price and stock for parts already known by SKU
 *   syncCatalogue   pull the supplier's whole list (feed URL); null when it has none
 *   placeOrder      send a purchase order, through the API or as an email
 */
export interface SupplierDriver {
  id: SupplierDriverId;
  /** Searches hit the supplier live (true) or the imported catalogue (false). */
  liveSearch(ctx: DriverContext): boolean;
  searchParts(ctx: DriverContext, query: string, limit: number): Promise<SupplierOffer[]>;
  getOffers(ctx: DriverContext, skus: readonly string[]): Promise<SupplierOffer[]>;
  syncCatalogue(ctx: DriverContext): Promise<CatalogueRead | null>;
  placeOrder(ctx: DriverContext, order: PurchaseOrderDoc): Promise<OrderOutcome>;
  /** Throws a readable error when the credentials do not work. */
  testConnection(ctx: DriverContext): Promise<void>;
}

/** A driver refused for a reason a person can act on. */
export class SupplierError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "blocked" | "unavailable" | "input" = "unavailable",
  ) {
    super(message);
    this.name = "SupplierError";
  }
}
