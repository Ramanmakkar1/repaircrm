import { canSeeMoney, isMoneyHref } from "@/lib/money-access";

/** A small round mark over a hub picture, so look-alike tiles (add vs find) differ by shape, not colour. */
export type HubMark = "add" | "find" | "ask" | "import";

/**
 * What a hub tile can show live: the hub page fills these in from the shop's
 * own numbers ("5 unpaid", "2 ready"). See app/(app)/counter/[area]/hub-counts.ts.
 */
export type HubCountKey =
  | "repairs-open" | "repairs-ready" | "repairs-overdue"
  | "invoices-unpaid" | "invoices-partial" | "recurring-active" | "estimates-open"
  | "customers-total" | "enquiries-new" | "replies"
  | "stock-low" | "orders-open" | "suppliers-total"
  | "appointments-today" | "drawers-open";

export type WorkspaceAction = {
  label: string;
  description: string;
  href: string;
  ownerOnly?: boolean;
  hideForTech?: boolean;
  /** Picture name (components/ui/art.tsx), drawn as an icon. Each tile on one hub gets its own, so no two look alike. */
  photo?: string;
  /** The heading it sits under on a long hub (More tools). Without one it goes in the last group. */
  group?: string;
  mark?: HubMark;
  /** A live number for the tile (see HubCountKey). */
  count?: HubCountKey;
  /** The count needs someone (ready, overdue, unpaid, low): shown as a pill with its word. */
  alert?: boolean;
  /** Money: hidden from technicians. The rule itself lives in lib/money-access.ts and is enforced on the server; this only keeps them from tapping into a page that will refuse them. */
  money?: boolean;
};
export type Workspace = {
  title: string;
  description: string;
  route: string;
  steps: string[];
  actions: WorkspaceAction[];
  /** A money hub (Invoices, Sell): the hub page 404s for a technician (requireMoneyUser). */
  money?: boolean;
};


export const TOUCH_WORKSPACES: Record<string, Workspace> = {
  repairs: {
    title: "Repairs", description: "Check in a device, follow the work, and hand it back.", route: "/tickets",
    steps: ["Check in", "Repair", "Invoice", "Hand back"],
    actions: [
      { label: "New repair", description: "Start with the customer and device.", href: "/tickets/new", photo: "phone", mark: "add" },
      { label: "Find a repair", description: "Open a job and update its progress.", href: "/tickets", photo: "repair-tools", count: "repairs-open" },
      { label: "Ready for pickup", description: "Find devices ready to go home.", href: "/tickets?status=Ready%20for%20Pickup", photo: "pickup-bag", count: "repairs-ready", alert: true },
      { label: "Overdue repairs", description: "Review work past its promised date.", href: "/tickets?due=overdue", photo: "time-clock", count: "repairs-overdue", alert: true },
    ],
  },
  invoices: {
    money: true,
    title: "Invoices", description: "Create a bill, collect payment, and keep track of what is owed.", route: "/invoices",
    steps: ["Choose customer", "Add items", "Review", "Send or collect"],
    actions: [
      { label: "New invoice", description: "Choose a customer, then add items.", href: "/invoices/new", photo: "invoice-pad", mark: "add" },
      { label: "Find an invoice", description: "View, print, or send an existing bill.", href: "/invoices", photo: "printer", mark: "find" },
      { label: "Unpaid invoices", description: "Sent and part-paid invoices waiting for payment.", href: "/invoices?status=unpaid", photo: "card-terminal", count: "invoices-unpaid", alert: true },
      { label: "Part-paid invoices", description: "Find invoices with a remaining balance.", href: "/invoices?status=PARTIAL", photo: "cash-register", count: "invoices-partial", alert: true },
      { label: "Recurring invoices", description: "Manage bills that repeat.", href: "/invoices/recurring", photo: "time-clock", count: "recurring-active" },
      { label: "Quotes", description: "Prepare a quote before billing.", href: "/estimates", photo: "price-tag", count: "estimates-open" },
    ],
  },
  sales: {
    money: true,
    title: "POS & payments", description: "Tap a product, choose a customer, and take payment.", route: "/pos",
    steps: ["Add products or repair", "Choose customer", "Take payment", "Receipt"],
    actions: [
      { label: "New sale", description: "Sell products or collect a repair payment.", href: "/pos", photo: "card-terminal" },
      { label: "Find a receipt", description: "Open the invoice from an earlier sale.", href: "/invoices", photo: "printer", mark: "find" },
      { label: "Cash drawers", description: "Open, count, or close a drawer.", href: "/pos/drawers", photo: "cash-register", count: "drawers-open" },
    ],
  },
  customers: {
    title: "Customers", description: "Keep customer details, devices, and repair history together.", route: "/customers",
    steps: ["Find or add", "Open customer", "View repairs & invoices"],
    actions: [
      { label: "Find a customer", description: "Search by name, phone, or email.", href: "/customers", photo: "customers-cards", mark: "find", count: "customers-total" },
      { label: "New customer", description: "Add someone to your shop.", href: "/customers/new", photo: "wallet-case", mark: "add" },
      { label: "Import customers", description: "Bring in an existing customer list.", href: "/customers/import", hideForTech: true, photo: "import-folder", mark: "import" },
      { label: "Enquiries", description: "Follow up with people asking for help.", href: "/leads", photo: "gaming-headset", mark: "ask", count: "enquiries-new", alert: true },
    ],
  },
  products: {
    title: "Stock", description: "Find photos, prices, and stock in one place.", route: "/inventory",
    steps: ["Find a product", "Check stock", "Receive or sell"],
    actions: [
      { label: "View stock", description: "See parts, accessories, and services.", href: "/inventory", photo: "parts-bin", mark: "find" },
      { label: "Add product", description: "Add a product, price, and photo.", href: "/inventory/new", photo: "price-tag", mark: "add", money: true },
      { label: "Purchase orders", description: "Order parts and receive deliveries.", href: "/inventory/purchase-orders", ownerOnly: true, photo: "delivery-boxes", count: "orders-open" },
      { label: "Suppliers", description: "Manage where your parts come from.", href: "/inventory/vendors", ownerOnly: true, photo: "delivery-van", count: "suppliers-total" },
      { label: "Import stock", description: "Upload an existing product list.", href: "/inventory/import", ownerOnly: true, photo: "import-folder", mark: "import" },
    ],
  },
  appointments: {
    title: "Appointments", description: "Book appointments and see who is coming to the shop.", route: "/appointments",
    steps: ["Choose a day", "Book an appointment", "Check in a repair"],
    actions: [
      { label: "Open appointments", description: "View the calendar or book an appointment.", href: "/appointments", photo: "diary", count: "appointments-today" },
      { label: "Check in a repair", description: "Start a job when the customer arrives.", href: "/tickets/new", photo: "phone", mark: "add" },
      { label: "Enquiries", description: "Follow up and book an appointment.", href: "/leads", photo: "gaming-headset", mark: "ask", count: "enquiries-new", alert: true },
    ],
  },
  tools: {
    title: "More", description: "Everything else your shop needs, grouped in one place.", route: "/settings",
    steps: [],
    // A phone has four tabs, so this page holds every place that is not one of them
    // (tests/touch-workspace.test.ts checks it for each role). Most used first.
    actions: [
      { label: "Customers", description: "Find someone or add them.", href: "/customers", group: "Every day", photo: "customers-cards", count: "customers-total" },
      { label: "Inbox", description: "Texts and emails.", href: "/inbox", group: "Every day", photo: "inbox", count: "replies", alert: true },
      { label: "Stock", description: "Parts and prices.", href: "/inventory", group: "Every day", photo: "parts-bin", count: "stock-low", alert: true },
      { label: "Invoices", description: "Bills you have sent.", href: "/invoices", group: "Every day", photo: "card-terminal", money: true, count: "invoices-unpaid", alert: true },
      { label: "Quotes", description: "Prices waiting for a yes.", href: "/estimates", group: "Every day", photo: "price-tag", money: true, count: "estimates-open" },
      { label: "Appointments", description: "The calendar and bookings.", href: "/appointments", group: "Every day", photo: "diary", count: "appointments-today" },
      { label: "Enquiries", description: "People asking for help.", href: "/leads", group: "Every day", photo: "gaming-headset", mark: "ask", count: "enquiries-new", alert: true },
      { label: "Settings", description: "Shop details, staff and printing.", href: "/settings", group: "Shop", photo: "gears" },
      { label: "Reports", description: "Takings, repairs and stock.", href: "/reports", group: "Shop", photo: "report-chart" },
      { label: "Shop overview", description: "Today's jobs, queues and money.", href: "/dashboard", group: "Shop", photo: "tablet" },
      { label: "Time clock", description: "Clock in, clock out and hours.", href: "/time-clock", group: "Shop", photo: "time-clock" },
      { label: "Switch staff", description: "Hand this device to someone else.", href: "/staff-switch", group: "Shop", photo: "switch-staff" },
      { label: "New quote", description: "Price a job for a customer.", href: "/estimates/new", group: "Money", photo: "new-quote", mark: "add", money: true },
      { label: "Recurring invoices", description: "Bills that repeat.", href: "/invoices/recurring", group: "Money", hideForTech: true, photo: "invoice-pad", count: "recurring-active" },
      { label: "Cash drawers", description: "Open, count and close the till.", href: "/pos/drawers", group: "Money", money: true, photo: "cash-register", count: "drawers-open" },
      { label: "Purchase orders", description: "Order parts and receive deliveries.", href: "/inventory/purchase-orders", group: "Buying parts", ownerOnly: true, photo: "delivery-boxes", count: "orders-open" },
      { label: "Suppliers", description: "Where you buy parts.", href: "/inventory/vendors", group: "Buying parts", ownerOnly: true, photo: "delivery-van" },
      { label: "Find a part", description: "Search your suppliers' prices.", href: "/inventory/find-part", group: "Buying parts", photo: "find-part", mark: "find" },
      { label: "Marketing", description: "Follow-ups that send themselves.", href: "/marketing", group: "Set up and grow", photo: "megaphone" },
      { label: "Shop display", description: "The wall screen for the workshop.", href: "/display", group: "Set up and grow", photo: "display-screen" },
      { label: "Assistant settings", description: "Set up the shop assistant.", href: "/settings/assistant", group: "Set up and grow", ownerOnly: true, photo: "microphone" },
      { label: "Import customers", description: "Bring in your contact list.", href: "/customers/import", group: "Set up and grow", hideForTech: true, photo: "usb-flash-drive", mark: "import" },
      { label: "Import stock", description: "Excel, CSV or Google Sheets.", href: "/inventory/import", group: "Set up and grow", ownerOnly: true, photo: "import-folder", mark: "import" },
      { label: "Import repairs", description: "Old jobs from another system.", href: "/tickets/import", group: "Set up and grow", ownerOnly: true, photo: "toolbox", mark: "import" },
    ],
  },
};

/** The hub's actions under their headings, in the order the headings first appear; one unnamed group when none is named. */
export function workspaceGroups(actions: WorkspaceAction[]): { label: string; actions: WorkspaceAction[] }[] {
  const groups = new Map<string, WorkspaceAction[]>();
  const fallback = actions.findLast((action) => action.group)?.group ?? "";
  for (const action of actions) {
    const label = action.group ?? fallback;
    groups.set(label, [...(groups.get(label) ?? []), action]);
  }
  return [...groups].map(([label, items]) => ({ label, actions: items }));
}

export function workspaceActions(workspace: Workspace, role: string) {
  const tech = !canSeeMoney(role);
  return workspace.actions.filter(
    (action) =>
      (!action.ownerOnly || role === "OWNER") &&
      (!action.hideForTech || !tech) &&
      // A money tile, flagged or not, never reaches a technician.
      (!tech || (!action.money && !isMoneyHref(action.href))),
  );
}

/* -------------------------------------------------------------------------- */
/* Back                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Every signed-in screen, as a pattern (`[id]` is any one segment). Back walks
 * up the address until it lands on one of these, so a deep page always has a
 * real parent: Edit customer goes to the customer, a supplier to Suppliers, a
 * purchase order to Purchase orders, a recurring schedule to Recurring.
 */
const SCREENS = [
  "/appointments", "/counter", "/counter/[id]", "/dashboard", "/display", "/reports", "/setup", "/time-clock",
  "/customers", "/customers/new", "/customers/import", "/customers/[id]", "/customers/[id]/edit", "/customers/[id]/statement",
  "/estimates", "/estimates/new", "/estimates/[id]", "/estimates/[id]/edit",
  "/inventory", "/inventory/new", "/inventory/import", "/inventory/[id]", "/inventory/[id]/edit", "/inventory/[id]/label",
  "/inventory/purchase-orders", "/inventory/purchase-orders/new", "/inventory/purchase-orders/[id]",
  "/inventory/vendors", "/inventory/vendors/[id]",
  "/invoices", "/invoices/new", "/invoices/[id]", "/invoices/[id]/edit",
  "/invoices/recurring", "/invoices/recurring/new", "/invoices/recurring/[id]", "/invoices/recurring/[id]/edit",
  "/inbox", "/inbox/[id]",
  "/leads", "/leads/new", "/leads/[id]",
  "/marketing", "/marketing/new", "/marketing/[id]", "/marketing/[id]/edit",
  "/pos", "/pos/drawers",
  "/settings", "/settings/assistant", "/settings/integrations/xero-tenant",
  "/tickets", "/tickets/new", "/tickets/import", "/tickets/[id]",
].map((pattern) => pattern.split("/").filter(Boolean));

/** The fixed words of every screen: "new" is never an id, "vendors" never a product. */
const STATIC_SEGMENTS = new Set(SCREENS.flatMap((parts) => parts.filter((part) => part !== "[id]")));

function screenPattern(path: string): string[] | null {
  const parts = path.split("/").filter(Boolean);
  // Exact words beat an id: /inventory/vendors is Suppliers, not a product called "vendors".
  const exact = SCREENS.find((pattern) => pattern.length === parts.length && pattern.every((part, index) => part === parts[index]));
  if (exact) return exact;
  return SCREENS.find((pattern) => pattern.length === parts.length && pattern.every((part, index) => part === parts[index] || (part === "[id]" && !STATIC_SEGMENTS.has(parts[index])))) ?? null;
}

/** Is this a screen of the signed-in app (any page in the table above)? */
export function isAppScreen(path: string): boolean {
  return screenPattern(path.split(/[?#]/)[0]) !== null;
}

/**
 * Where Back goes when there is no earlier screen in this visit to return to
 * (a bookmark, a link from an email, a fresh tab): the nearest real screen
 * above this one, and Home from a first-level page.
 */
export function workspaceBack(path: string) {
  const clean = path.split(/[?#]/)[0];
  if (clean === "/counter" || clean.startsWith("/counter/") || clean === "/dashboard") return "/counter";
  const parts = clean.split("/").filter(Boolean);
  // An address the app does not know (an old link, a typo) goes to its area's list.
  if (!screenPattern(clean)) return parts.length > 1 ? `/${parts[0]}` : "/counter";
  for (let length = parts.length - 1; length >= 1; length -= 1) {
    const candidate = `/${parts.slice(0, length).join("/")}`;
    if (screenPattern(candidate)) return candidate;
  }
  return "/counter";
}

/** An entry form: going "back" into one after saving would only show an empty form again. */
export function isEntryForm(path: string): boolean {
  return /\/(?:new|edit)$/.test(path.split(/[?#]/)[0]);
}

const LIST_NAMES: Record<string, string> = {
  "/counter": "Home",
  "/tickets": "Repairs",
  "/customers": "Customers",
  "/invoices": "Invoices",
  "/invoices/recurring": "Recurring invoices",
  "/estimates": "Quotes",
  "/inventory": "Stock",
  "/inventory/vendors": "Suppliers",
  "/inventory/purchase-orders": "Purchase orders",
  "/inventory/import": "Import stock",
  "/inventory/find-part": "Find a part",
  "/staff-switch": "Switch staff",
  "/account": "Account",
  "/inventory/reorder": "Reorder",
  "/customers/import": "Import customers",
  "/tickets/import": "Import repairs",
  "/inbox": "Inbox",
  "/leads": "Enquiries",
  "/appointments": "Appointments",
  "/pos": "POS",
  "/pos/drawers": "Cash drawers",
  "/reports": "Reports",
  "/settings": "Settings",
  "/marketing": "Marketing",
  "/time-clock": "Time clock",
  "/dashboard": "Shop overview",
  "/display": "Shop display",
  "/setup": "Setup",
};

const RECORD_NAMES: Record<string, string> = {
  tickets: "Repair",
  customers: "Customer",
  invoices: "Invoice",
  estimates: "Quote",
  inventory: "Product",
  inbox: "Conversation",
  leads: "Enquiry",
  marketing: "Campaign",
};

/**
 * What a screen is called on a Back button ("Back to Repairs"): the plain
 * names the shop uses, never the address. A filtered list keeps its list name;
 * the Pickup counter is named for what it is.
 */
export function screenName(href: string): string {
  const [path, query = ""] = href.split("?");
  if (path === "/tickets" && /status=Ready(?:%20|\+| )for(?:%20|\+| )Pickup/i.test(query)) return "Pickup";
  if (LIST_NAMES[path]) return LIST_NAMES[path];
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "counter" && parts[1]) return TOUCH_WORKSPACES[parts[1]]?.title ?? "Home";
  if (parts[0] === "settings") return "Settings";
  if (path.startsWith("/inventory/vendors/")) return "Supplier";
  if (path.startsWith("/inventory/purchase-orders/")) return "Purchase order";
  if (path.startsWith("/invoices/recurring/")) return "Recurring invoice";
  if (parts.length >= 2 && RECORD_NAMES[parts[0]]) return RECORD_NAMES[parts[0]];
  return LIST_NAMES[`/${parts[0] ?? ""}`] ?? "Home";
}

/* -------------------------------------------------------------------------- */
/* Pictures                                                                    */
/* -------------------------------------------------------------------------- */

/** The picture for each area's header: the same photos the Home tiles use. */
const WORKSPACE_PHOTO: Record<string, string> = {
  repairs: "phone",
  invoices: "invoice-pad",
  sales: "cash-register",
  customers: "customers-cards",
  products: "parts-bin",
  appointments: "diary",
  tools: "toolbox",
};

/** Exact links (with their filter) first, then the page, so "Unpaid invoices" and "All invoices" can differ. */
const ACTION_PHOTO: Record<string, string> = {
  "/tickets?status=Ready%20for%20Pickup": "pickup-bag",
  "/tickets?due=overdue": "time-clock",
  "/invoices?status=unpaid": "card-terminal",
  "/invoices?status=PARTIAL": "cash-register",
  "/tickets": "phone",
  "/tickets/new": "phone",
  "/invoices": "invoice-pad",
  "/invoices/new": "invoice-pad",
  "/invoices/recurring": "time-clock",
  "/estimates": "price-tag",
  "/estimates/new": "price-tag",
  "/pos": "card-terminal",
  "/pos/drawers": "cash-register",
  "/customers": "customers-cards",
  "/customers/new": "wallet-case",
  "/customers/import": "import-folder",
  "/leads": "gaming-headset",
  "/inventory": "parts-bin",
  "/inventory?filter=low": "screen-protector",
  "/inventory/new": "price-tag",
  "/inventory/purchase-orders": "delivery-boxes",
  "/inventory/vendors": "delivery-van",
  "/inventory/import": "import-folder",
  "/appointments": "diary",
  "/settings": "gears",
  "/settings/assistant": "microphone",
  "/reports": "report-chart",
  "/dashboard": "tablet",
  "/marketing": "megaphone",
  "/time-clock": "time-clock",
  "/display": "display-screen",
};

export function workspacePhoto(key: string): string {
  return WORKSPACE_PHOTO[key] ?? "toolbox";
}

/** Every action on a hub screen gets a picture; anything unmapped falls back to the area's own. */
export function actionPhoto(href: string, fallback: string): string {
  return ACTION_PHOTO[href] ?? ACTION_PHOTO[href.split("?")[0]] ?? fallback;
}

/** The tile picture for one hub action: its own, then the page's, then the hub's. */
export function hubTilePhoto(action: WorkspaceAction, fallback: string): string {
  return action.photo ?? actionPhoto(action.href, fallback);
}
