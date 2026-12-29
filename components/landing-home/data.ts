import { COMPARE_LINKS } from "@/components/marketing/content/compare";
import { PHOTOS, SHOTS } from "@/components/landing/media";

/**
 * One repair, start to finish. The home page tells the whole product through
 * it, in the order a shop actually works, on real app screens.
 */
export const REPAIR_STEPS = [
  {
    id: "check-in",
    stamp: "Checked in",
    title: "Check it in",
    body: "Name or phone number, tap the device, tap the fault. Walk-ins can do it themselves on a tablet or by scanning the code on your counter.",
    shot: SHOTS.newRepair,
    phone: SHOTS.newRepairPhone,
  },
  {
    id: "quote",
    stamp: "Quote approved",
    title: "Get a yes on the price",
    body: "Send the quote as a link. Your customer approves and signs it on their own phone, with nothing to install and no password.",
    shot: SHOTS.quote,
    phone: SHOTS.quotePhone,
  },
  {
    id: "bench",
    stamp: "On the bench",
    title: "Fix it",
    body: "Photos, checklist, parts on order and notes stay on the repair. Technicians see the job. They don't see your takings or what parts cost you.",
    shot: SHOTS.job,
    phone: SHOTS.jobPhone,
  },
  {
    id: "pay",
    stamp: "Paid",
    title: "Take the money",
    body: "The repair and the case they picked up at the counter go on one bill. Cash, card or a bit of both, with any deposit already taken off.",
    shot: SHOTS.sell,
    phone: SHOTS.posPhone,
  },
  {
    id: "pickup",
    stamp: "Collected",
    title: "Hand it back",
    body: "Everything ready to go is on one list. Print or send the receipt with the warranty on it, and the parts you used are already taken off your stock.",
    shot: SHOTS.pickup,
    phone: SHOTS.pickupPhone,
  },
] as const;

/** The shops it is made for, each with its own page. */
export const SHOP_KINDS = [
  { name: "Phone repair", href: "/software/phone-repair-shop-software", photo: PHOTOS.phoneRepair },
  { name: "Computer repair", href: "/software/computer-repair-shop-software", photo: PHOTOS.laptopRepair },
  { name: "Game console repair", href: "/software/game-console-repair-software", photo: PHOTOS.consoleRepair },
  { name: "Electronics repair", href: "/software/electronics-repair-shop-software", photo: PHOTOS.devices },
] as const;

/** Services a shop connects with its own account (components/marketing/content/features.ts, integrations-and-api). */
export const CONNECTS = ["Stripe", "Square", "QuickBooks Online", "Xero", "Twilio", "MobileSentrix"] as const;

/** The work around the repair. */
export const AROUND = [
  {
    title: "Take payment without retyping it",
    body: "The repair is already on the bill. Add a case or a screen guard, then take cash, card or both, and the till works out the change.",
    link: "How the till works",
    href: "/features/point-of-sale",
    photo: PHOTOS.payLaugh,
    card: { label: "Total", value: "$264.12", note: "Screen and glass guard on one bill" },
  },
  {
    title: "Know what is in the drawer",
    body: "Parts come off your stock as you use them. Low ones line up for reordering, and the order goes to your supplier as a PDF.",
    link: "How stock works",
    href: "/features/inventory-management",
    photo: PHOTOS.stockShelf,
    card: { label: "iPhone 12 Battery", value: "14 in stock", note: "Counts down as you use them" },
  },
] as const;

/** Who uses the shop's tablet. `key` picks that person's column in ROLE_ROWS. */
export const ROLES = [
  { key: "tech", name: "Technician", photo: PHOTOS.technician },
  { key: "desk", name: "Front desk", photo: PHOTOS.frontDesk },
  { key: "owner", name: "Owner", photo: PHOTOS.owner },
] as const;

/** What each role can see, as enforced on the server (lib/money-access.ts). */
export const ROLE_ROWS = [
  { what: "Repairs, notes, photos and checklists", tech: true, desk: true, owner: true },
  { what: "Customers and messages", tech: true, desk: true, owner: true },
  { what: "Invoices, payments and the till", tech: false, desk: true, owner: true },
  { what: "Takings and reports", tech: false, desk: true, owner: true },
  { what: "What parts cost you, and your margin", tech: false, desk: false, owner: true },
  { what: "Shop settings and ordering stock", tech: false, desk: false, owner: true },
] as const;

/**
 * Lowest published monthly price for each product, billed monthly, from the
 * comparison pages (components/marketing/content/compare.ts holds the sources).
 */
export const PRICE_CHECKED = "December 14, 2026";
export const PRICE_ROWS = [
  { name: "RepairDesk", price: "$99", per: "One store", catch: "5 staff per store", href: COMPARE_LINKS["repairdesk-alternative"].href },
  { name: "RepairShopr", price: "US$89.99", per: "One location", catch: "1 staff account, 75 tickets and invoices a month", href: COMPARE_LINKS["repairshopr-alternative"].href },
  { name: "Orderry", price: "US$39", per: "One location", catch: "2 staff, 100 work orders every 30 days", href: COMPARE_LINKS["orderry-alternative"].href },
] as const;

export const ASSISTANT_EXAMPLES = [
  "Which repairs are late?",
  "How many iPhone 13 batteries do we have?",
  "How did we do today?",
] as const;

export const FAQ_ITEMS = [
  {
    id: "hardware",
    q: "Do I need new counter hardware to run Repairs helper?",
    a: "No. Repairs helper runs smoothly in the browser on the iPad, Android tablet, phone, or bench computer you already own. Use any built-in camera to scan ticket barcodes and part bins, and record payments from your existing card machine or a connected Stripe/Square terminal.",
  },
  {
    id: "tech-privacy",
    q: "Can I hide money from technicians?",
    a: "Yes. Give them the technician role. They check in repairs, move them along, add notes and order parts, but prices, invoices, takings and what parts cost you are never sent to their screen.",
  },
  {
    id: "two-modes",
    q: "Can the counter have big buttons and the office have tables?",
    a: "Yes. Easy mode has large picture buttons for the front desk. Full view has tables for the office. Both show the same live records, and each device remembers which one it uses.",
  },
  {
    id: "import",
    q: "Can I bring my customers, stock and past repairs with me?",
    a: "Yes. Import your customers, parts and past repairs from a spreadsheet, and check every row before it's saved. Past invoices, payments and photos don't move across. You can export your own records to CSV at any time.",
  },
  {
    id: "portal",
    q: "Do customers need to download an app to approve quotes?",
    a: "No. They open a private link in their phone's browser. It shows how the repair is going, what's on the quote, and a button to approve it.",
  },
  {
    id: "early-access",
    q: "Is the beta really $0 with no credit card?",
    a: "Yes. There is no billing prompt during the beta: create your shop and start booking repairs. When paid plans arrive later, we will give plenty of notice well in advance, and you always keep full access to export your records.",
  },
] as const;
