/**
 * Client-side Shop Profile & Shop Type Preset store (Phase 1 UI-first).
 *
 * Cleanly abstracted behind one module so we can wire `shopType`, setup
 * completion, shop basics, and enabled workspace modules to PostgreSQL later
 * without changing any UI component call site.
 *
 * Isolation rules:
 * - Demo mode stores under a dedicated key (`rh_demo_profile_v1`) so each
 *   visitor's demo selection persists in their own browser without affecting
 *   anyone else or leaking into real shop accounts.
 * - Real shops store under a shop-scoped key (`rh_shop_profile_v1:<shopId>`).
 *   Real shops NEVER inherit demo state.
 */

export const SHOP_TYPE_IDS = [
  "phone_tablet",
  "computer_laptop",
  "console_microsoldering",
  "tv_electronics",
] as const;

export type ShopTypeId = (typeof SHOP_TYPE_IDS)[number];

export const WORKSPACE_MODULE_IDS = [
  "counter_pos",
  "quotes_estimates",
  "appointments",
  "parts_stock",
  "customer_portal",
  "waiting_room_tv",
] as const;

export type WorkspaceModuleId = (typeof WORKSPACE_MODULE_IDS)[number];

export type EnabledModules = Record<WorkspaceModuleId, boolean>;

export interface WorkspaceModuleMeta {
  id: WorkspaceModuleId;
  label: string;
  shortLabel: string;
  description: string;
  href: string;
  /** Financial surfaces stay hidden from TECH roles regardless of toggle. */
  money?: boolean;
}

export const WORKSPACE_MODULES: readonly WorkspaceModuleMeta[] = [
  {
    id: "counter_pos",
    label: "Counter POS",
    shortLabel: "POS",
    description: "Fast walk-in sales for accessories, cables, cases, and chargers.",
    href: "/pos",
    money: true,
  },
  {
    id: "quotes_estimates",
    label: "Quotes & Estimates",
    shortLabel: "Quotes",
    description: "Send repair estimates for customer approval before starting work.",
    href: "/estimates",
    money: true,
  },
  {
    id: "appointments",
    label: "Appointments",
    shortLabel: "Booking",
    description: "Schedule drop-offs, bench diagnostics, and pickup slots.",
    href: "/appointments",
  },
  {
    id: "parts_stock",
    label: "Parts Stock",
    shortLabel: "Parts",
    description: "Track screens, batteries, boards, low-stock alerts, and reorders.",
    href: "/inventory",
  },
  {
    id: "customer_portal",
    label: "Customer Portal",
    shortLabel: "Portal",
    description: "Let customers check repair progress, approve quotes, and pay online.",
    href: "/settings?tab=connect",
  },
  {
    id: "waiting_room_tv",
    label: "Waiting-room TV",
    shortLabel: "Display",
    description: "Live status board showing ready repairs for lobby screens.",
    href: "/display",
  },
] as const;

export type CounterCardIconKey =
  | "smartphone"
  | "laptop"
  | "cpu"
  | "tv"
  | "wrench"
  | "shopping_bag"
  | "package"
  | "receipt"
  | "file_text"
  | "calendar"
  | "users"
  | "check_circle"
  | "clock"
  | "microscope"
  | "mail"
  | "shield_check"
  | "truck"
  | "alert_triangle"
  | "bar_chart"
  | "monitor"
  | "megaphone"
  | "grid";

export type StatusTone = "new" | "in-progress" | "waiting" | "ready" | "resolved" | "overdue" | "neutral";

export type CounterMetricKey =
  | "open"
  | "ready"
  | "inProgress"
  | "waitingParts"
  | "unpaid"
  | "low"
  | "booked"
  | "enquiries"
  | "pendingEstimates"
  | "warranty";

export interface CounterCardDef {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  icon: CounterCardIconKey;
  tone: StatusTone;
  metric?: CounterMetricKey;
  metricSuffix?: string;
  alertMetric?: CounterMetricKey;
  alertSuffix?: string;
  money?: boolean;
  ownerOnly?: boolean;
  /** Optional module gate: only shown in primary Counter grid when this module is enabled. */
  requiresModule?: WorkspaceModuleId;
}

export interface PrimaryActionDef {
  label: string;
  shortSubtitle: string;
  subtitle: string;
  href: string;
  icon: CounterCardIconKey;
  money?: boolean;
  requiresModule?: WorkspaceModuleId;
}

export interface StatusPillDef {
  id: string;
  label: string;
  href: string;
  metric: CounterMetricKey;
  tone: StatusTone;
  money?: boolean;
  requiresModule?: WorkspaceModuleId;
}

export interface CoreNavDef {
  key: string;
  label: string;
  shortLabel: string;
  href: string;
  iconKey: "counter" | "repairs" | "customers" | "sell" | "estimates" | "appointments" | "stock";
  money?: boolean;
  also?: string[];
}

export interface ShopTypePreset {
  id: ShopTypeId;
  name: string;
  shortName: string;
  demoShopName: string;
  summary: string;
  counterSubtitle: string;
  /** Bench-safe subtitle for TECH accounts (zero checkout/quote/invoice phrasing). */
  techCounterSubtitle: string;
  highlights: readonly [string, string, string];
  icon: CounterCardIconKey;
  defaultModules: EnabledModules;
  primaryAction: PrimaryActionDef;
  secondaryAction: PrimaryActionDef;
  /** Fallback secondary action if primary secondaryAction is gated (e.g. POS disabled or TECH). */
  fallbackSecondaryAction: PrimaryActionDef;
  statusPills: readonly StatusPillDef[];
  /** Exactly 5 everyday sidebar items (role-filtered at render time). */
  coreNav: readonly CoreNavDef[];
  counterCards: readonly CounterCardDef[];
}

export const SHOP_TYPE_PRESETS: Record<ShopTypeId, ShopTypePreset> = {
  phone_tablet: {
    id: "phone_tablet",
    name: "Phone & Tablet Repair",
    shortName: "Phone & Tablet",
    demoShopName: "Apex Phone & Tablet Repair",
    summary:
      "Fast walk-in intake, quick accessory sales, screen & battery stock, and a ready-for-pickup queue.",
    counterSubtitle: "Walk-in intake, quick accessory checkout, and same-day pickups.",
    techCounterSubtitle: "Walk-in repairs, bench progress, and same-day pickups.",
    highlights: ["Fast walk-in check-in", "Quick accessory POS", "Screen & battery stock"],
    icon: "smartphone",
    defaultModules: {
      counter_pos: true,
      quotes_estimates: true,
      appointments: false,
      parts_stock: true,
      customer_portal: true,
      waiting_room_tv: false,
    },
    primaryAction: {
      label: "New repair",
      shortSubtitle: "Walk-in check-in",
      subtitle: "Check in a phone or tablet",
      href: "/tickets/new",
      icon: "wrench",
    },
    secondaryAction: {
      label: "New sale",
      shortSubtitle: "Quick checkout",
      subtitle: "Accessories, cases & cables",
      href: "/pos",
      icon: "shopping_bag",
      money: true,
      requiresModule: "counter_pos",
    },
    fallbackSecondaryAction: {
      label: "Pickup queue",
      shortSubtitle: "Ready devices",
      subtitle: "Hand back finished repairs",
      href: "/tickets?status=Ready%20for%20Pickup",
      icon: "check_circle",
    },
    statusPills: [
      { id: "open", label: "Walk-in queue", href: "/tickets", metric: "open", tone: "new" },
      { id: "ready", label: "Ready for pickup", href: "/tickets?status=Ready%20for%20Pickup", metric: "ready", tone: "ready" },
      { id: "low", label: "Low parts", href: "/inventory?filter=low", metric: "low", tone: "in-progress", requiresModule: "parts_stock" },
    ],
    coreNav: [
      { key: "counter", label: "Home", shortLabel: "Home", href: "/counter", iconKey: "counter" },
      { key: "repairs", label: "Repairs", shortLabel: "Repairs", href: "/tickets", iconKey: "repairs", also: ["/appointments"] },
      { key: "customers", label: "Customers", shortLabel: "Customers", href: "/customers", iconKey: "customers", also: ["/leads"] },
      { key: "sales", label: "Sell", shortLabel: "Sell", href: "/pos", iconKey: "sell", money: true, also: ["/invoices", "/estimates"] },
      { key: "stock", label: "Stock", shortLabel: "Stock", href: "/inventory", iconKey: "stock" },
    ],
    counterCards: [
      {
        id: "walkin-repairs",
        title: "Walk-in repairs",
        subtitle: "Active screens, batteries & charge ports",
        href: "/tickets",
        icon: "smartphone",
        tone: "new",
        metric: "open",
        metricSuffix: "open",
      },
      {
        id: "pickup-queue",
        title: "Ready for pickup",
        subtitle: "Finished devices ready for customer handoff",
        href: "/tickets?status=Ready%20for%20Pickup",
        icon: "check_circle",
        tone: "ready",
        alertMetric: "ready",
        alertSuffix: "ready",
      },
      {
        id: "accessory-pos",
        title: "Quick accessory sale",
        subtitle: "Cases, tempered glass & chargers",
        href: "/pos",
        icon: "shopping_bag",
        tone: "resolved",
        money: true,
        requiresModule: "counter_pos",
      },
      {
        id: "quick-stock",
        title: "Screen & battery stock",
        subtitle: "Check popular models & restock alerts",
        href: "/inventory?filter=low",
        icon: "package",
        tone: "in-progress",
        alertMetric: "low",
        alertSuffix: "low",
        requiresModule: "parts_stock",
      },
      {
        id: "take-payment",
        title: "Take payment",
        subtitle: "Collect unpaid repair balances",
        href: "/invoices?status=unpaid",
        icon: "receipt",
        tone: "waiting",
        alertMetric: "unpaid",
        alertSuffix: "unpaid",
        money: true,
      },
      {
        id: "find-customer",
        title: "Customers",
        subtitle: "Look up phone number or repeat visits",
        href: "/customers",
        icon: "users",
        tone: "neutral",
      },
    ],
  },

  computer_laptop: {
    id: "computer_laptop",
    name: "Computer & Laptop Repair",
    shortName: "Computer & Laptop",
    demoShopName: "Northside Computer & Laptop",
    summary:
      "Diagnostics intake, quotes awaiting approval, bench queue, parts ordering, and clean invoicing.",
    counterSubtitle: "Bench diagnostics, quote approvals, parts orders, and client invoicing.",
    techCounterSubtitle: "Bench diagnostics, hardware repairs, and parts status.",
    highlights: ["Diagnostics intake", "Quotes & approvals", "Parts ordering & bench"],
    icon: "laptop",
    defaultModules: {
      counter_pos: false,
      quotes_estimates: true,
      appointments: true,
      parts_stock: true,
      customer_portal: true,
      waiting_room_tv: false,
    },
    primaryAction: {
      label: "New diagnostic",
      shortSubtitle: "Log PC or Mac",
      subtitle: "Check in a laptop or desktop",
      href: "/tickets/new",
      icon: "laptop",
    },
    secondaryAction: {
      label: "New quote",
      shortSubtitle: "Send estimate",
      subtitle: "Build a parts & labour quote",
      href: "/estimates/new",
      icon: "file_text",
      money: true,
      requiresModule: "quotes_estimates",
    },
    fallbackSecondaryAction: {
      label: "Bench queue",
      shortSubtitle: "In progress",
      subtitle: "Open active bench tickets",
      href: "/tickets?status=In%20Progress",
      icon: "wrench",
    },
    statusPills: [
      { id: "bench", label: "On bench", href: "/tickets?status=In%20Progress", metric: "inProgress", tone: "in-progress" },
      { id: "quotes", label: "Quotes awaiting", href: "/estimates", metric: "pendingEstimates", tone: "waiting", money: true, requiresModule: "quotes_estimates" },
      { id: "parts", label: "Waiting parts", href: "/tickets?status=Waiting%20for%20Parts", metric: "waitingParts", tone: "new" },
      { id: "ready", label: "Ready pickup", href: "/tickets?status=Ready%20for%20Pickup", metric: "ready", tone: "ready" },
    ],
    coreNav: [
      { key: "counter", label: "Home", shortLabel: "Home", href: "/counter", iconKey: "counter" },
      { key: "repairs", label: "Bench", shortLabel: "Bench", href: "/tickets", iconKey: "repairs", also: ["/appointments"] },
      { key: "customers", label: "Customers", shortLabel: "Customers", href: "/customers", iconKey: "customers", also: ["/leads"] },
      { key: "quotes", label: "Quotes", shortLabel: "Quotes", href: "/estimates", iconKey: "estimates", money: true, also: ["/invoices", "/pos"] },
      { key: "stock", label: "Parts", shortLabel: "Parts", href: "/inventory", iconKey: "stock" },
    ],
    counterCards: [
      {
        id: "bench-queue",
        title: "Bench queue",
        subtitle: "Diagnostics, OS builds & hardware jobs",
        href: "/tickets",
        icon: "laptop",
        tone: "in-progress",
        metric: "open",
        metricSuffix: "open",
      },
      {
        id: "quotes-approval",
        title: "Quotes & estimates",
        subtitle: "Estimates awaiting customer approval",
        href: "/estimates",
        icon: "file_text",
        tone: "waiting",
        alertMetric: "pendingEstimates",
        alertSuffix: "open",
        money: true,
        requiresModule: "quotes_estimates",
      },
      {
        id: "parts-ordering",
        title: "Parts ordering",
        subtitle: "Order screens, SSDs, RAM & batteries",
        href: "/inventory/purchase-orders",
        icon: "truck",
        tone: "new",
        ownerOnly: true,
        requiresModule: "parts_stock",
      },
      {
        id: "client-invoicing",
        title: "Invoicing",
        subtitle: "Send bills and track unpaid balances",
        href: "/invoices?status=unpaid",
        icon: "receipt",
        tone: "resolved",
        alertMetric: "unpaid",
        alertSuffix: "unpaid",
        money: true,
      },
      {
        id: "ready-pickup",
        title: "Ready for pickup",
        subtitle: "Completed laptops & desktops awaiting handoff",
        href: "/tickets?status=Ready%20for%20Pickup",
        icon: "check_circle",
        tone: "ready",
        alertMetric: "ready",
        alertSuffix: "ready",
      },
      {
        id: "customers",
        title: "Customers & businesses",
        subtitle: "Device history, serials & contacts",
        href: "/customers",
        icon: "users",
        tone: "neutral",
      },
    ],
  },

  console_microsoldering: {
    id: "console_microsoldering",
    name: "Console & Micro-soldering",
    shortName: "Console & Board Lab",
    demoShopName: "MicroBench Console & Board Lab",
    summary:
      "Board-level bench queue, waiting-on-parts tracker, mail-in log, and microscope diagnostic notes.",
    counterSubtitle: "Board-level queue, IC & port tracking, mail-ins, and zero retail clutter.",
    techCounterSubtitle: "Board-level bench queue, IC & port tracking, and diagnostic notes.",
    highlights: ["Board-level bench queue", "Waiting-on-parts tracker", "Mail-in & diagnostic log"],
    icon: "cpu",
    defaultModules: {
      counter_pos: false,
      quotes_estimates: true,
      appointments: false,
      parts_stock: true,
      customer_portal: true,
      waiting_room_tv: false,
    },
    primaryAction: {
      label: "Log board / console",
      shortSubtitle: "Drop-off or mail-in",
      subtitle: "Log console, GPU or logic board",
      href: "/tickets/new",
      icon: "cpu",
    },
    secondaryAction: {
      label: "Waiting on parts",
      shortSubtitle: "ICs & donors",
      subtitle: "Track backordered chips & ports",
      href: "/tickets?status=Waiting%20for%20Parts",
      icon: "clock",
    },
    fallbackSecondaryAction: {
      label: "Mail-in log",
      shortSubtitle: "Incoming parcels",
      subtitle: "Check new mail-in requests",
      href: "/leads",
      icon: "mail",
    },
    statusPills: [
      { id: "bench", label: "On scope / bench", href: "/tickets?status=In%20Progress", metric: "inProgress", tone: "in-progress" },
      { id: "parts", label: "Waiting on parts", href: "/tickets?status=Waiting%20for%20Parts", metric: "waitingParts", tone: "waiting" },
      { id: "mailin", label: "Mail-in enquiries", href: "/leads?status=NEW", metric: "enquiries", tone: "new" },
      { id: "ready", label: "Ready to return", href: "/tickets?status=Ready%20for%20Pickup", metric: "ready", tone: "ready" },
    ],
    coreNav: [
      { key: "counter", label: "Home", shortLabel: "Home", href: "/counter", iconKey: "counter" },
      { key: "repairs", label: "Bench", shortLabel: "Bench", href: "/tickets", iconKey: "repairs", also: ["/appointments"] },
      { key: "customers", label: "Customers", shortLabel: "Customers", href: "/customers", iconKey: "customers", also: ["/leads"] },
      { key: "quotes", label: "Quotes", shortLabel: "Quotes", href: "/estimates", iconKey: "estimates", money: true, also: ["/invoices"] },
      { key: "stock", label: "Parts", shortLabel: "Parts", href: "/inventory", iconKey: "stock" },
    ],
    counterCards: [
      {
        id: "board-queue",
        title: "Board-level bench queue",
        subtitle: "HDMI ports, retimers, USB-C & board trace work",
        href: "/tickets",
        icon: "cpu",
        tone: "in-progress",
        metric: "open",
        metricSuffix: "on bench",
      },
      {
        id: "waiting-parts",
        title: "Waiting on parts",
        subtitle: "Chips, donor boards & special-order ICs",
        href: "/tickets?status=Waiting%20for%20Parts",
        icon: "clock",
        tone: "waiting",
        alertMetric: "waitingParts",
        alertSuffix: "waiting",
      },
      {
        id: "mailin-log",
        title: "Mail-in & drop-off log",
        subtitle: "Track incoming parcels and repair requests",
        href: "/leads",
        icon: "mail",
        tone: "new",
        alertMetric: "enquiries",
        alertSuffix: "new",
      },
      {
        id: "diagnostic-notes",
        title: "Diagnostic notes & photos",
        subtitle: "Active boards with microscope shots & notes",
        href: "/tickets?status=In%20Progress",
        icon: "microscope",
        tone: "neutral",
        metric: "inProgress",
        metricSuffix: "active",
      },
      {
        id: "board-quotes",
        title: "Repair quotes",
        subtitle: "Send board-level quotes before soldering",
        href: "/estimates",
        icon: "file_text",
        tone: "resolved",
        alertMetric: "pendingEstimates",
        alertSuffix: "open",
        money: true,
        requiresModule: "quotes_estimates",
      },
      {
        id: "ready-return",
        title: "Ready for pickup / ship",
        subtitle: "Tested consoles ready for handoff or return post",
        href: "/tickets?status=Ready%20for%20Pickup",
        icon: "check_circle",
        tone: "ready",
        alertMetric: "ready",
        alertSuffix: "ready",
      },
    ],
  },

  tv_electronics: {
    id: "tv_electronics",
    name: "TV & General Electronics",
    shortName: "TV & Electronics",
    demoShopName: "Metro TV & Electronics Repair",
    summary:
      "Appointments & drop-offs, estimates, bulky-item warranty tracking, and smooth pickup handoff.",
    counterSubtitle: "Scheduled drop-offs, board & panel estimates, warranty bays, and pickup handoff.",
    techCounterSubtitle: "Scheduled drop-offs, warranty bays, and ready units.",
    highlights: ["Appointments & drop-offs", "Estimates & warranty", "Bulky-item pickup handoff"],
    icon: "tv",
    defaultModules: {
      counter_pos: false,
      quotes_estimates: true,
      appointments: true,
      parts_stock: true,
      customer_portal: true,
      waiting_room_tv: true,
    },
    primaryAction: {
      label: "New drop-off",
      shortSubtitle: "Check in unit",
      subtitle: "Log TV, audio or appliance repair",
      href: "/tickets/new",
      icon: "tv",
    },
    secondaryAction: {
      label: "Appointments",
      shortSubtitle: "Drop-off slots",
      subtitle: "Schedule bay drop-off or callout",
      href: "/appointments",
      icon: "calendar",
      requiresModule: "appointments",
    },
    fallbackSecondaryAction: {
      label: "New estimate",
      shortSubtitle: "Quote repair",
      subtitle: "Estimate power board or panel work",
      href: "/estimates/new",
      icon: "file_text",
      money: true,
    },
    statusPills: [
      { id: "booked", label: "Booked today", href: "/appointments", metric: "booked", tone: "new", requiresModule: "appointments" },
      { id: "warranty", label: "Warranty jobs", href: "/tickets", metric: "warranty", tone: "waiting" },
      { id: "estimates", label: "Estimates open", href: "/estimates", metric: "pendingEstimates", tone: "in-progress", money: true, requiresModule: "quotes_estimates" },
      { id: "ready", label: "Ready handoff", href: "/tickets?status=Ready%20for%20Pickup", metric: "ready", tone: "ready" },
    ],
    coreNav: [
      { key: "counter", label: "Home", shortLabel: "Home", href: "/counter", iconKey: "counter" },
      { key: "repairs", label: "Repairs", shortLabel: "Repairs", href: "/tickets", iconKey: "repairs" },
      { key: "customers", label: "Customers", shortLabel: "Customers", href: "/customers", iconKey: "customers", also: ["/leads"] },
      { key: "quotes", label: "Quotes", shortLabel: "Quotes", href: "/estimates", iconKey: "estimates", money: true, also: ["/invoices", "/pos"] },
      { key: "stock", label: "Parts", shortLabel: "Parts", href: "/inventory", iconKey: "stock" },
    ],
    counterCards: [
      {
        id: "appointments-dropoffs",
        title: "Appointments & drop-offs",
        subtitle: "Today's scheduled drop-offs & callouts",
        href: "/appointments",
        icon: "calendar",
        tone: "new",
        metric: "booked",
        metricSuffix: "today",
        requiresModule: "appointments",
      },
      {
        id: "tv-estimates",
        title: "Estimates & approvals",
        subtitle: "Power board, T-Con & backlight quotes",
        href: "/estimates",
        icon: "file_text",
        tone: "waiting",
        alertMetric: "pendingEstimates",
        alertSuffix: "open",
        money: true,
        requiresModule: "quotes_estimates",
      },
      {
        id: "bulky-warranty",
        title: "Active repairs & warranty",
        subtitle: "Track bay locations and warranty claims",
        href: "/tickets",
        icon: "shield_check",
        tone: "in-progress",
        metric: "open",
        metricSuffix: "open",
      },
      {
        id: "pickup-handoff",
        title: "Pickup handoff",
        subtitle: "Verified units ready to clear bay space",
        href: "/tickets?status=Ready%20for%20Pickup",
        icon: "check_circle",
        tone: "ready",
        alertMetric: "ready",
        alertSuffix: "ready",
      },
      {
        id: "take-payment",
        title: "Invoices & payment",
        subtitle: "Collect balance before loading out",
        href: "/invoices?status=unpaid",
        icon: "receipt",
        tone: "resolved",
        alertMetric: "unpaid",
        alertSuffix: "unpaid",
        money: true,
      },
      {
        id: "boards-parts",
        title: "Parts & boards",
        subtitle: "LED strips, capacitors & power boards",
        href: "/inventory",
        icon: "package",
        tone: "neutral",
        alertMetric: "low",
        alertSuffix: "low",
        requiresModule: "parts_stock",
      },
    ],
  },
};

export const SHOP_TYPE_LIST: readonly ShopTypePreset[] = SHOP_TYPE_IDS.map(
  (id) => SHOP_TYPE_PRESETS[id],
);

export const CURRENCY_OPTIONS = [
  { code: "USD", symbol: "$", label: "USD ($)" },
  { code: "CAD", symbol: "$", label: "CAD ($)" },
  { code: "GBP", symbol: "£", label: "GBP (£)" },
  { code: "EUR", symbol: "€", label: "EUR (€)" },
  { code: "AUD", symbol: "$", label: "AUD ($)" },
  { code: "INR", symbol: "₹", label: "INR (₹)" },
] as const;

export interface ShopBasics {
  name: string;
  phone: string;
  email: string;
  address: string;
  taxRate: string;
  currency: string;
  logoDataUrl: string | null;
}

export interface ShopProfileUiState {
  shopType: ShopTypeId;
  setupCompleted: boolean;
  setupBarDismissed: boolean;
  basics: ShopBasics;
  enabledModules: EnabledModules;
  updatedAt: string | null;
}

export type ProfileScope =
  | { kind: "demo" }
  | { kind: "shop"; shopId: string };

export const DEMO_STORAGE_KEY = "rh_demo_profile_v1";
export const SHOP_STORAGE_PREFIX = "rh_shop_profile_v1:";
export const SHOP_PROFILE_EVENT = "rh-shop-profile-change";

export function isShopTypeId(value: unknown): value is ShopTypeId {
  return typeof value === "string" && (SHOP_TYPE_IDS as readonly string[]).includes(value);
}

/**
 * What this shop calls an area, the same word everywhere: the rail, the phone
 * tab bar and the page title ("Bench" for a computer shop's /tickets, "Parts"
 * for its /inventory). Falls back to the plain name for an area that is not one
 * of the shop's five core places.
 */
export function areaLabel(shopType: ShopTypeId, href: string, fallback: string): string {
  const path = href.split(/[?#]/)[0];
  return getShopTypePreset(shopType).coreNav.find((item) => item.href === path)?.label ?? fallback;
}

export function getShopTypePreset(id: ShopTypeId): ShopTypePreset {
  return SHOP_TYPE_PRESETS[id] ?? SHOP_TYPE_PRESETS.phone_tablet;
}

export function defaultModulesForShopType(shopType: ShopTypeId): EnabledModules {
  return { ...getShopTypePreset(shopType).defaultModules };
}

export function defaultShopProfile(
  shopType: ShopTypeId = "phone_tablet",
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  const preset = getShopTypePreset(shopType);
  return {
    shopType: preset.id,
    setupCompleted: false,
    setupBarDismissed: false,
    basics: {
      name: fallbackBasics?.name ?? "",
      phone: fallbackBasics?.phone ?? "",
      email: fallbackBasics?.email ?? "",
      address: fallbackBasics?.address ?? "",
      taxRate: fallbackBasics?.taxRate ?? "",
      currency: fallbackBasics?.currency ?? "USD",
      logoDataUrl: fallbackBasics?.logoDataUrl ?? null,
    },
    enabledModules: defaultModulesForShopType(preset.id),
    updatedAt: null,
  };
}

export function storageKeyForScope(scope: ProfileScope): string {
  return scope.kind === "demo"
    ? DEMO_STORAGE_KEY
    : `${SHOP_STORAGE_PREFIX}${scope.shopId}`;
}

function normalizeModules(
  raw: unknown,
  shopType: ShopTypeId,
): EnabledModules {
  const defaults = defaultModulesForShopType(shopType);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const obj = raw as Record<string, unknown>;
  const out = { ...defaults };
  for (const id of WORKSPACE_MODULE_IDS) {
    if (typeof obj[id] === "boolean") out[id] = obj[id];
  }
  return out;
}

function normalizeBasics(
  raw: unknown,
  fallback?: Partial<ShopBasics>,
  setupCompleted = false,
): ShopBasics {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const nonEmptyOrFallback = (val: unknown, fb = "") =>
    typeof val === "string" && val.trim().length > 0 ? val : fb;
  const optionalStr = (val: unknown, fb = "") => {
    if (typeof val === "string") {
      if (val.trim().length > 0 || setupCompleted) return val;
    }
    return fb;
  };
  const logo =
    typeof obj.logoDataUrl === "string" && obj.logoDataUrl.startsWith("data:image/")
      ? obj.logoDataUrl
      : null;
  return {
    name: nonEmptyOrFallback(obj.name, fallback?.name ?? ""),
    phone: nonEmptyOrFallback(obj.phone, fallback?.phone ?? ""),
    email: nonEmptyOrFallback(obj.email, fallback?.email ?? ""),
    address: optionalStr(obj.address, fallback?.address ?? ""),
    taxRate: optionalStr(obj.taxRate, fallback?.taxRate ?? ""),
    currency: nonEmptyOrFallback(obj.currency, fallback?.currency ?? "USD") || "USD",
    logoDataUrl: logo,
  };
}

export function parseStoredProfile(
  rawJson: string | null,
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const shopType: ShopTypeId = isShopTypeId(parsed.shopType)
      ? parsed.shopType
      : "phone_tablet";
    const setupCompleted = parsed.setupCompleted === true;
    return {
      shopType,
      setupCompleted,
      setupBarDismissed: parsed.setupBarDismissed === true,
      basics: normalizeBasics(parsed.basics, fallbackBasics, setupCompleted),
      enabledModules: normalizeModules(parsed.enabledModules, shopType),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return null;
  }
}

export function readShopProfile(
  scope: ProfileScope,
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  const key = storageKeyForScope(scope);
  if (typeof window !== "undefined") {
    try {
      const stored = parseStoredProfile(window.localStorage.getItem(key), fallbackBasics);
      if (stored) return stored;
    } catch {
      // Storage unavailable (private browsing / quota) — fall back cleanly.
    }
  }
  const initial = defaultShopProfile("phone_tablet", fallbackBasics);
  if (scope.kind === "demo" && isDemoDefaultShopName(initial.basics.name)) {
    initial.basics.name = SHOP_TYPE_PRESETS.phone_tablet.demoShopName;
  }
  return initial;
}

export function writeShopProfile(
  scope: ProfileScope,
  state: ShopProfileUiState,
): ShopProfileUiState {
  const stamped: ShopProfileUiState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        storageKeyForScope(scope),
        JSON.stringify(stamped),
      );
      window.dispatchEvent(new Event(SHOP_PROFILE_EVENT));
    } catch {
      // Ignore storage quota / restricted context errors.
    }
  }
  return stamped;
}

const ALL_DEMO_DEFAULT_NAMES = new Set<string>(
  SHOP_TYPE_LIST.map((preset) => preset.demoShopName),
);

export function isDemoDefaultShopName(name: string): boolean {
  const trimmed = name.trim();
  return (
    trimmed.length === 0 ||
    ALL_DEMO_DEFAULT_NAMES.has(trimmed) ||
    trimmed === "Demo Repair Shop"
  );
}

/**
 * Called from `/demo` when a visitor selects one of the 4 shop types.
 * Saves into the browser's dedicated demo profile key and resets module
 * presets to match the chosen shop type.
 */
export function enterDemoShopType(
  shopType: ShopTypeId,
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  const preset = getShopTypePreset(shopType);
  const current = readShopProfile({ kind: "demo" }, fallbackBasics);
  const keepCustomName = !isDemoDefaultShopName(current.basics.name);

  return writeShopProfile(
    { kind: "demo" },
    {
      ...current,
      shopType: preset.id,
      basics: {
        ...current.basics,
        name: keepCustomName ? current.basics.name : preset.demoShopName,
      },
      enabledModules: defaultModulesForShopType(preset.id),
    },
  );
}

/**
 * Called from the Demo Bar's "Switch shop type" menu for instant 1-click
 * switching across all 4 shop types.
 */
export function switchDemoShopType(
  shopType: ShopTypeId,
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  return enterDemoShopType(shopType, fallbackBasics);
}

/** Clears demo browser state back to the default Phone & Tablet preset. */
export function resetDemoShopProfile(
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
      window.dispatchEvent(new Event(SHOP_PROFILE_EVENT));
    } catch {
      // Ignore storage errors.
    }
  }
  const fresh = readShopProfile({ kind: "demo" }, fallbackBasics);
  return {
    ...fresh,
    basics: {
      ...fresh.basics,
      name: SHOP_TYPE_PRESETS.phone_tablet.demoShopName,
    },
  };
}

/** Saves the completed 3-step `/setup` wizard state into browser storage. */
export function completeShopSetup(
  scope: ProfileScope,
  payload: {
    shopType: ShopTypeId;
    basics: ShopBasics;
    enabledModules: EnabledModules;
  },
): ShopProfileUiState {
  return writeShopProfile(scope, {
    shopType: payload.shopType,
    setupCompleted: true,
    setupBarDismissed: false,
    basics: {
      name: payload.basics.name.trim(),
      phone: payload.basics.phone.trim(),
      email: payload.basics.email.trim(),
      address: payload.basics.address.trim(),
      taxRate: payload.basics.taxRate.trim(),
      currency: payload.basics.currency || "USD",
      logoDataUrl: payload.basics.logoDataUrl,
    },
    enabledModules: { ...payload.enabledModules },
    updatedAt: new Date().toISOString(),
  });
}

export function dismissSetupProgressBar(
  scope: ProfileScope,
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  const current = readShopProfile(scope, fallbackBasics);
  return writeShopProfile(scope, {
    ...current,
    setupBarDismissed: true,
  });
}

export function toggleWorkspaceModule(
  scope: ProfileScope,
  moduleId: WorkspaceModuleId,
  enabled: boolean,
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  const current = readShopProfile(scope, fallbackBasics);
  return writeShopProfile(scope, {
    ...current,
    enabledModules: {
      ...current.enabledModules,
      [moduleId]: enabled,
    },
  });
}

export function updateShopTypeForScope(
  scope: ProfileScope,
  shopType: ShopTypeId,
  fallbackBasics?: Partial<ShopBasics>,
): ShopProfileUiState {
  if (scope.kind === "demo") return switchDemoShopType(shopType, fallbackBasics);
  const current = readShopProfile(scope, fallbackBasics);
  const changingType = current.shopType !== shopType || current.updatedAt === null;
  return writeShopProfile(scope, {
    ...current,
    shopType,
    enabledModules: changingType
      ? defaultModulesForShopType(shopType)
      : current.enabledModules,
  });
}

export interface SetupProgressStep {
  id: string;
  label: string;
  nextLabel: string;
  href: string;
  done: boolean;
}

export interface SetupProgressSummary {
  completedCount: number;
  totalCount: number;
  nextTask: SetupProgressStep | null;
  allDone: boolean;
  steps: SetupProgressStep[];
}

export interface RealOnboardingInput {
  completed: readonly string[];
  skipped: readonly string[];
  finishedAt?: string | null;
  dismissed?: boolean;
  shopName: string;
  shopPhone: string;
  shopTaxRateBps: number;
  teamCount: number;
  productCount: number;
  stripeConnected: boolean;
}

const REAL_ONBOARDING_STEPS = [
  { key: "shop", title: "Your shop" },
  { key: "team", title: "Your team" },
  { key: "payments", title: "Getting paid" },
  { key: "items", title: "Your first items" },
  { key: "ready", title: "Ready" },
] as const;

/**
 * Computes the `/counter` Setup Progress Bar from the real 5-step `/setup`
 * wizard state (`Shop.settings.onboarding`) and live database counts.
 *
 * Each step links directly to `/setup?step=<key>` so owners can resume
 * immediately where they left off.
 */
export function computeRealOnboardingProgress(
  input: RealOnboardingInput,
): SetupProgressSummary {
  const completedSet = new Set(input.completed);
  const doneByKey: Record<(typeof REAL_ONBOARDING_STEPS)[number]["key"], boolean> = {
    shop:
      completedSet.has("shop") ||
      (input.shopName.trim().length >= 2 &&
        input.shopPhone.trim().length >= 5 &&
        input.shopTaxRateBps > 0),
    team: completedSet.has("team") || input.teamCount > 1,
    payments: completedSet.has("payments") || input.stripeConnected,
    items: completedSet.has("items") || input.productCount > 0,
    ready: completedSet.has("ready") || Boolean(input.finishedAt),
  };

  const steps: SetupProgressStep[] = REAL_ONBOARDING_STEPS.map((step) => ({
    id: step.key,
    label: step.title,
    nextLabel: step.title,
    href: `/setup?step=${step.key}`,
    done: doneByKey[step.key],
  }));

  const completedCount = steps.filter((s) => s.done).length;
  const nextTask = steps.find((s) => !s.done) ?? null;

  return {
    completedCount,
    totalCount: steps.length,
    nextTask,
    allDone: completedCount === steps.length,
    steps,
  };
}

/**
 * Computes the sleek owner progress bar at the top of `/counter`.
 * Keeps 5 clear, actionable milestones so owners see concrete next steps
 * (such as adding their logo or tax rate) without clutter.
 */
export function computeSetupProgress(
  profile: ShopProfileUiState,
  serverMeta?: {
    hasLogo?: boolean;
    taxRateBps?: number;
    hasShopName?: boolean;
    hasPhone?: boolean;
    hasEmail?: boolean;
  },
): SetupProgressSummary {
  const hasName = profile.basics.name.trim().length >= 2 || Boolean(serverMeta?.hasShopName);
  const hasPhone = profile.basics.phone.trim().length >= 5 || Boolean(serverMeta?.hasPhone);
  const hasEmail = profile.basics.email.trim().includes("@") || Boolean(serverMeta?.hasEmail);
  const hasLogo = Boolean(profile.basics.logoDataUrl) || Boolean(serverMeta?.hasLogo);
  const taxTrimmed = profile.basics.taxRate.trim();
  const parsedTax = Number(taxTrimmed);
  const hasTax =
    (taxTrimmed.length > 0 && Number.isFinite(parsedTax) && parsedTax >= 0 && parsedTax <= 100) ||
    (serverMeta?.taxRateBps ?? 0) > 0;

  const steps: SetupProgressStep[] = [
    {
      id: "shop_type",
      label: "Pick your repair shop type",
      nextLabel: "Pick your shop type",
      href: "/setup?step=1",
      done: profile.setupCompleted || Boolean(profile.updatedAt),
    },
    {
      id: "shop_basics",
      label: "Add shop name, phone & email",
      nextLabel: "Add your shop contact details",
      href: "/setup?step=2",
      done: hasName && hasPhone && hasEmail,
    },
    {
      id: "workspace_tools",
      label: "Choose your starting workspace tools",
      nextLabel: "Pick your starting tools",
      href: "/setup?step=3",
      done: profile.setupCompleted,
    },
    {
      id: "shop_logo",
      label: "Add your shop logo",
      nextLabel: "Add your shop logo",
      href: "/setup?step=2",
      done: hasLogo,
    },
    {
      id: "tax_currency",
      label: "Set sales tax & currency",
      nextLabel: "Set your sales tax rate",
      href: "/settings?tab=shop",
      done: hasTax,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const nextTask = steps.find((s) => !s.done) ?? null;
  return {
    completedCount,
    totalCount: steps.length,
    nextTask,
    allDone: completedCount === steps.length,
    steps,
  };
}
