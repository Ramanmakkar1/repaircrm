export type PreviewTheme = "light" | "dark";

export const THEME_OPTIONS: {
  id: PreviewTheme;
  label: string;
}[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "Counter", href: "#modes" },
  { label: "Pricing", href: "#pricing" },
  { label: "Guides", href: "/guides" },
  { label: "Contact", href: "/contact" },
] as const;

export const HERO_TRUST_POINTS = [
  "$0 early access",
  "No setup fees",
  "No lock-in",
  "Works on tablet & phone",
] as const;

export interface CounterQueueRow {
  id: string;
  device: string;
  issue: string;
  customer: string;
  tech: string;
  status: "Ready" | "On bench" | "Waiting parts" | "Checked in";
  tone: "green" | "amber" | "violet" | "blue";
  due: string;
}

export const HERO_COUNTER_ROWS: CounterQueueRow[] = [
  {
    id: "RH-1048",
    device: "iPhone 15 Pro",
    issue: "OLED screen assembly",
    customer: "Maya Patel",
    tech: "Devon",
    status: "Ready",
    tone: "green",
    due: "Paid · $219",
  },
  {
    id: "RH-1047",
    device: "MacBook Air M2",
    issue: "USB-C board & clean",
    customer: "Liam Brooks",
    tech: "Marco",
    status: "On bench",
    tone: "amber",
    due: "Due 4:30 PM",
  },
  {
    id: "RH-1045",
    device: "PlayStation 5",
    issue: "HDMI port micro-solder",
    customer: "Jordan Reyes",
    tech: "Devon",
    status: "Waiting parts",
    tone: "violet",
    due: "Part arrives Tue",
  },
  {
    id: "RH-1042",
    device: "iPad Air 5",
    issue: "Glass digitizer & frame",
    customer: "Hannah Chen",
    tech: "Priya",
    status: "Checked in",
    tone: "blue",
    due: "Quote sent",
  },
];

export const DEVICE_CATEGORIES = [
  { id: "phones", label: "Phones" },
  { id: "laptops", label: "Laptops & PCs" },
  { id: "tablets", label: "Tablets" },
  { id: "consoles", label: "Game Consoles" },
  { id: "tvs", label: "TVs & Audio" },
  { id: "micro", label: "Micro-soldering" },
] as const;

export const EASY_MODE_TILES = [
  {
    id: "new-repair",
    label: "New Repair",
    sub: "Step-by-step intake",
    accent: true,
    badge: "Tap to start",
  },
  {
    id: "quick-sale",
    label: "Quick Sale",
    sub: "Cases, cables & glass",
    accent: false,
    badge: "POS",
  },
  {
    id: "pickup",
    label: "Ready for Pickup",
    sub: "5 devices waiting",
    accent: false,
    badge: "5 ready",
  },
  {
    id: "lookup",
    label: "Parts Lookup",
    sub: "Scan SKU or bin code",
    accent: false,
    badge: "342 SKUs",
  },
  {
    id: "checkin",
    label: "Walk-in Queue",
    sub: "2 self-checked in",
    accent: false,
    badge: "2 new",
  },
  {
    id: "pin",
    label: "Switch Staff",
    sub: "4-digit counter PIN",
    accent: false,
    badge: "Devon (TECH)",
  },
] as const;

export const FULL_VIEW_STOCK_ROWS = [
  {
    sku: "SCR-IP15P-OLED",
    part: "iPhone 15 Pro Soft OLED",
    supplier: "MobileSentrix",
    onHand: 7,
    reorder: 4,
    status: "In stock",
    tone: "green" as const,
  },
  {
    sku: "IC-PS5-HDMI",
    part: "PS5 HDMI Retimer + Port",
    supplier: "Injured Gadgets",
    onHand: 2,
    reorder: 5,
    status: "Low stock",
    tone: "red" as const,
  },
  {
    sku: "BAT-MBA-A2669",
    part: "MacBook Air M2 Battery",
    supplier: "CoreParts North",
    onHand: 4,
    reorder: 3,
    status: "PO #208 open",
    tone: "amber" as const,
  },
  {
    sku: "CHG-NSW-USBC",
    part: "Switch M92T36 + USB-C",
    supplier: "MobileSentrix",
    onHand: 11,
    reorder: 6,
    status: "In stock",
    tone: "green" as const,
  },
  {
    sku: "SCR-S24U-SVC",
    part: "Galaxy S24 Ultra Service Pack",
    supplier: "Samsung Dist.",
    onHand: 1,
    reorder: 3,
    status: "Low stock",
    tone: "red" as const,
  },
];

export const FULL_VIEW_PO_ROWS = [
  {
    po: "PO #208",
    supplier: "CoreParts North",
    items: "6 items · MacBook batteries",
    total: "$486.00",
    status: "In transit",
    tone: "amber" as const,
  },
  {
    po: "PO #209",
    supplier: "Injured Gadgets",
    items: "10× PS5 HDMI + Retimer IC",
    total: "$215.00",
    status: "Draft ready",
    tone: "blue" as const,
  },
  {
    po: "PO #206",
    supplier: "MobileSentrix",
    items: "12× iPhone 15 Soft OLED",
    total: "$1,140.00",
    status: "Received",
    tone: "green" as const,
  },
  {
    po: "PO #205",
    supplier: "Samsung Dist.",
    items: "4× S24 Ultra Service Pack",
    total: "$692.00",
    status: "Backorder",
    tone: "red" as const,
  },
];

export const FULL_VIEW_REPORT_ROWS = [
  {
    metric: "Repair labor & parts",
    count: "9 tickets",
    amount: "$1,528.00",
    note: "+14% vs last Tue",
    tone: "green" as const,
  },
  {
    metric: "Front-counter POS sales",
    count: "6 orders",
    amount: "$314.00",
    note: "Cases, glass & cables",
    tone: "blue" as const,
  },
  {
    metric: "Deposits collected",
    count: "3 bookings",
    amount: "$180.00",
    note: "Applied on pickup",
    tone: "amber" as const,
  },
  {
    metric: "Card terminal close-out",
    count: "11 settled",
    amount: "$1,842.00",
    note: "Drawer balanced",
    tone: "green" as const,
  },
];

export type StickyFeatureId =
  | "counter"
  | "repairs"
  | "sales"
  | "stock"
  | "portal"
  | "overview";

export interface StickyFeatureItem {
  id: StickyFeatureId;
  pillLabel: string;
  title: string;
  description: string;
  highlights: readonly string[];
  imageSrc: string;
  imageAlt: string;
}

export const STICKY_FEATURES: StickyFeatureItem[] = [
  {
    id: "counter",
    pillLabel: "Counter",
    title: "Counter & Easy Mode",
    description:
      "Open straight into New Repair, New Sale, and a live Needs Attention queue sized for busy front-desk tablets.",
    highlights: [
      "Big 48px+ picture tiles for one-tap intake and checkout",
      "Needs Attention queue surfaces overdue or ready pickups",
    ],
    imageSrc: "/marketing/app/home-tablet.webp",
    imageAlt:
      "Repairs helper Counter Home screen on a tablet with New repair and New sale actions, Needs attention list, and quick action tiles.",
  },
  {
    id: "repairs",
    pillLabel: "Repair ticket",
    title: "Repairs & job tickets",
    description:
      "Keep device specs, passcode notes, bench photos, parts used, and customer updates inside one clean repair record.",
    highlights: [
      "Guided status progression from check-in to ready pickup",
      "Call, text, print label, or attach parts right from the job",
    ],
    imageSrc: "/marketing/app/job-tablet.webp",
    imageAlt:
      "Repairs helper repair job ticket screen showing device details, status steps, customer contact buttons, and bench action tiles.",
  },
  {
    id: "sales",
    pillLabel: "Sales & payments",
    title: "POS, quotes & invoices",
    description:
      "Sell cases, cables, and tempered glass alongside repair balances in one fast checkout with cash, card, or split tenders.",
    highlights: [
      "Tap visual accessory tiles to build a counter basket fast",
      "Settle deposits, partial payments, and repair invoices together",
    ],
    imageSrc: "/marketing/app/pos-tablet.webp",
    imageAlt:
      "Repairs helper POS Sell screen on a tablet with picture-first product tiles on the left and active cart totals and payment buttons on the right.",
  },
  {
    id: "stock",
    pillLabel: "Stock & purchasing",
    title: "Live parts stock & purchasing",
    description:
      "Track screens, batteries, and charging ports with bin quantities, supplier reorder alerts, and CSV imports.",
    highlights: [
      "Picture-grouped parts catalog built for fast bench lookup",
      "Low-stock alerts and purchase orders linked to real repairs",
    ],
    imageSrc: "/marketing/app/inventory-tablet.webp",
    imageAlt:
      "Repairs helper Stock screen on a tablet displaying visual groups for screen guards, screens, and batteries with live on-hand counts.",
  },
  {
    id: "portal",
    pillLabel: "Customer portal",
    title: "Customer portal & walk-in check-in",
    description:
      "Let walk-ins enter device details on a lobby tablet or QR link, then watch live status and approve quotes on their phone.",
    highlights: [
      "Guided 4-step device intake feeds straight into the counter queue",
      "Private status & quote approval links with zero app install",
    ],
    imageSrc: "/marketing/app/new-repair-tablet.webp",
    imageAlt:
      "Repairs helper guided device check-in screen on a tablet showing device type tiles and live repair summary.",
  },
  {
    id: "overview",
    pillLabel: "Shop overview",
    title: "Shop overview & tech privacy",
    description:
      "Give owners a clear pulse on daily takings, money owed, and bench load while server-enforced TECH rules hide financials from technicians.",
    highlights: [
      "Today and 7-day takings, unpaid balances, and bench status breakdown",
      "2-second PIN staff switching keeps shared tablets locked down",
    ],
    imageSrc: "/marketing/app/dashboard.webp",
    imageAlt:
      "Repairs helper Shop overview dashboard showing daily and 7-day takings, money owed, and repairs on the bench by status.",
  },
];

export interface AiPromptDemo {
  id: string;
  prompt: string;
  summary: string;
  items: {
    ref: string;
    title: string;
    detail: string;
    pill: string;
    tone: "red" | "green" | "amber";
  }[];
  footerNote: string;
}

export const AI_PROMPT_DEMOS: AiPromptDemo[] = [
  {
    id: "overdue",
    prompt: "Show overdue repairs waiting on parts",
    summary: "Found 3 tickets waiting on parts past their promised date:",
    items: [
      {
        ref: "RH-1039",
        title: "PlayStation 5 · HDMI Retimer",
        detail: "Waiting 2 days · PO #204 arrives tomorrow morning",
        pill: "2d overdue",
        tone: "red",
      },
      {
        ref: "RH-1041",
        title: "Galaxy S24 Ultra · Display Pack",
        detail: "Waiting 1 day · Supplier backorder, 1 unit reserved",
        pill: "1d overdue",
        tone: "red",
      },
      {
        ref: "RH-1044",
        title: "MacBook Pro 16\" · Trackpad Flex",
        detail: "Waiting 18 hrs · Customer notified via portal link",
        pill: "Due today",
        tone: "amber",
      },
    ],
    footerNote: "Ask me to draft a status update message — nothing sends until you confirm.",
  },
  {
    id: "ready",
    prompt: "Today's ready-for-pickup tickets",
    summary: "5 repairs are tested and waiting at the pickup shelf ($742.00 balance due):",
    items: [
      {
        ref: "RH-1048",
        title: "iPhone 15 Pro · OLED Screen",
        detail: "Maya Patel · Paid in full · Shelf A-2",
        pill: "Paid",
        tone: "green",
      },
      {
        ref: "RH-1051",
        title: "MacBook Pro 14\" · Battery Swap",
        detail: "Noah Vance · $189.00 due on pickup · Shelf B-1",
        pill: "Ready",
        tone: "green",
      },
      {
        ref: "RH-1053",
        title: "iPad 10th Gen · Charging Port",
        detail: "Sofia Alvarez · $115.00 due · Portal reminder sent",
        pill: "Ready",
        tone: "green",
      },
    ],
    footerNote: "Role-aware: TECH staff see shelf locations and statuses without revenue totals.",
  },
  {
    id: "low-stock",
    prompt: "Low stock parts needed this week",
    summary: "3 fast-moving parts dropped below your reorder point:",
    items: [
      {
        ref: "IC-PS5-HDMI",
        title: "PS5 HDMI Port + Retimer IC",
        detail: "2 in Bin C-11 · Avg usage 6/week · Suggested order: 10",
        pill: "2 left",
        tone: "red",
      },
      {
        ref: "SCR-S24U-SVC",
        title: "Galaxy S24 Ultra Service Pack",
        detail: "1 in Bin A-09 · 2 open quotes need this screen",
        pill: "1 left",
        tone: "red",
      },
      {
        ref: "BAT-IP13-HI",
        title: "iPhone 13 High-Capacity Battery",
        detail: "3 in Bin B-03 · Reorder threshold is 5",
        pill: "3 left",
        tone: "amber",
      },
    ],
    footerNote: "Say \"Draft a supplier PO\" and I'll prepare the cart for your review.",
  },
];

export const SECURITY_CARDS = [
  {
    id: "hide-money",
    title: "Hide money from techs",
    description:
      "Server-enforced TECH role privacy strips daily sales, part costs, and profit margins before data ever reaches the bench tablet.",
  },
  {
    id: "pin-switch",
    title: "Quick PIN staff switching",
    description:
      "Share one counter iPad cleanly. Technicians swap sessions in two seconds with a 4-digit PIN and full activity attribution.",
  },
  {
    id: "two-factor",
    title: "2FA & live session protection",
    description:
      "Protect owner accounts with two-factor authentication and revoke lost or old counter browser sessions with one tap.",
  },
  {
    id: "data-yours",
    title: "Your data stays yours",
    description:
      "Export customers, invoices, payments, and shop reports to CSV whenever you need. No lock-in and no selling shop records.",
  },
] as const;

export const PRICING_CHECKLIST = [
  "Easy Mode touch counter & Full View desk tables",
  "Unlimited repair tickets, POS invoices, and quotes",
  "Whole team included with Owner, Front Desk, and TECH privacy roles",
  "Customer Portal, walk-in check-in, and waiting-room pickup board",
  "Live parts inventory, low-stock alerts, and supplier purchase orders",
  "Spreadsheet & CSV import plus anytime CSV data export",
] as const;

export const FAQ_ITEMS = [
  {
    id: "hardware",
    q: "Do I need new counter hardware to run Repairs helper?",
    a: "No. Repairs helper runs smoothly in the browser on the iPad, Android tablet, phone, or bench computer you already own. Use any built-in camera to scan ticket barcodes and part bins, and record payments from your existing card machine or a connected Stripe/Square terminal.",
  },
  {
    id: "tech-privacy",
    q: "How does hiding revenue and costs from technicians work?",
    a: "Staff assigned the TECH role have financial data restricted on the server, not just hidden with CSS. Techs can check in repairs, update bench statuses, log notes, and reserve parts, while daily sales totals, supplier costs, and margins stay strictly visible to owners.",
  },
  {
    id: "two-modes",
    q: "Can we use Easy Mode at the counter and Full View in the back office?",
    a: "Yes. Both modes run on the exact same live shop records. Counter staff can stay in Easy Mode with big 48px+ touch tiles, while managers switch to Full View for dense inventory tables, supplier purchase orders, and daily reports.",
  },
  {
    id: "import",
    q: "Can I bring my existing customers and parts stock with me?",
    a: "Yes. Upload a CSV or spreadsheet for your customers and parts inventory, preview how every column maps, and save directly into your workspace. You can also export customers, invoices, payments, and reports back to CSV at any time.",
  },
  {
    id: "portal",
    q: "Do customers need to download an app to approve quotes?",
    a: "Never. Every repair ticket generates a clean Customer Portal link they open straight in Safari or Chrome. They can check live repair progress, review line items, and tap Approve on a revised quote without calling your front desk.",
  },
  {
    id: "early-access",
    q: "Is early access really $0 with no credit card?",
    a: "Yes. There is no billing prompt during early access—just create your shop and start booking repairs. When paid plans arrive later, we will give plenty of notice well in advance, and you always keep full access to export your records.",
  },
] as const;

export const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/features" },
      { label: "Pricing", href: "/pricing" },
      { label: "Counter & Desk", href: "#modes" },
      { label: "Workflow Timeline", href: "#explorer" },
      { label: "AI Assistant", href: "#assistant" },
    ],
  },
  {
    title: "Repair Shops",
    links: [
      { label: "Phone repair shops", href: "/software/phone-repair-shop-software" },
      { label: "Computer repair shops", href: "/software/computer-repair-shop-software" },
      { label: "Electronics repair", href: "/software/electronics-repair-shop-software" },
      { label: "Game console repair", href: "/software/game-console-repair-software" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Guides", href: "/guides" },
      { label: "Compare software", href: "/compare" },
      { label: "Common questions", href: "#faq" },
      { label: "Contact support", href: "/contact" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Start free", href: "/signup" },
      { label: "Sign in", href: "/login" },
      { label: "Customer portal", href: "/portal" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
] as const;
