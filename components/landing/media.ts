/**
 * Every picture on the website, in one place: where the file is and what it
 * shows. Files live in public/. The screenshots are captured from the running
 * app (tablet 1024x768 @2x, phone 390x844 @3x) with the fictional "Demo Repair
 * Shop" data, so nothing here is a real customer.
 *
 * public/marketing/app/dashboard-2.webp is the Shop overview and is re-captured
 * whenever that screen changes; keep the file name.
 *
 * /marketing/* is served with a one-year immutable cache (next.config.ts).
 * After re-capturing a file under the same name, purge /marketing/app/* from the
 * CDN on deploy, or move them to a new folder name (that is why this one is `app`). (A `?v=` suffix no longer works on
 * its own: Next 16 refuses local image sources with a query string unless
 * images.localPatterns allows it.)
 */

const app = "/marketing/app";
/** The customer's quote page and the PC app: not changed by the December 2026 redesign. */
const older = "/marketing/screens";

/**
 * Real photographs of real repair work, from Pexels (free for commercial use,
 * no credit needed; the numbers are Pexels photo ids). Never AI-made pictures.
 * They are stock: do not say or imply that anyone in them works for, owns or
 * uses Repairs helper, and keep other companies' names out of the crop.
 */
const workshop = "/marketing/workshop";
export type Photo = { src: string; alt: string; width: number; height: number };
export const PHOTOS = {
  /** 33531806 */
  bench: { src: `${workshop}/bench.webp`, width: 1500, height: 1719, alt: "A technician in a blue T-shirt and work bib tests a laptop's circuit board with a multimeter." },
  /** 31862953 */
  phoneParts: { src: `${workshop}/phone-parts.webp`, width: 1500, height: 1000, alt: "A phone taken apart on a blue repair mat: battery, board, frame and screen laid out beside tweezers." },
  /** 6755137 */
  phoneMicroscope: { src: `${workshop}/phone-microscope.webp`, width: 1280, height: 1050, alt: "Two hands solder a phone's circuit board under a bench microscope." },
  /** 7639370 */
  laptop: { src: `${workshop}/laptop.webp`, width: 1500, height: 1000, alt: "A hand undoes a screw beside the fan of an opened laptop." },
  /** 24902947 */
  console: { src: `${workshop}/console.webp`, width: 1500, height: 1085, alt: "A game controller taken apart on a cutting mat, with its circuit board and a set of screwdriver bits." },
  /** 32208770 */
  board: { src: `${workshop}/board.webp`, width: 1500, height: 1145, alt: "Hands hold a small blue circuit board up to check its solder joints." },
  /** 8475145 */
  payment: { src: `${workshop}/payment.webp`, width: 1500, height: 1002, alt: "A customer holds a card to a card reader across a shop counter." },
  /** 5239876 */
  counter: { src: `${workshop}/counter.webp`, width: 1500, height: 1266, alt: "A card reader and a small paper bag on a wooden shop counter." },
  /** 33531812 */
  shelves: { src: `${workshop}/shelves.webp`, width: 1500, height: 1297, alt: "A technician works in front of shelves packed with parts, spools and cables." },
  /** 31869843 */
  desk: { src: `${workshop}/desk.webp`, width: 1920, height: 1150, alt: "A technician at a laptop on a workshop bench, with tools hanging on the wall behind." },
  /** 32208777 */
  workshop: { src: `${workshop}/workshop.webp`, width: 1500, height: 1797, alt: "Two technicians in blue T-shirts at work at their benches, seen from behind." },
  /** 34734505 */
  solder: { src: `${workshop}/solder.webp`, width: 1500, height: 1672, alt: "An older technician leans in close to repair a small circuit board." },
} as const satisfies Record<string, Photo>;

export const SHOTS = {
  home: {
    src: `${app}/home-tablet-2.webp`,
    alt: "The Home screen on a counter tablet: New repair, New sale and today's money on a blue panel, a Needs you list with counts, and boxes for Repairs, Pickup and pay, Take payment, Add customer, Find customer and Appointments.",
  },
  homePhone: {
    src: `${app}/home-phone-2.webp`,
    alt: "The same Home screen on a phone: today's takings and what is owed on a blue band, New repair and New sale side by side, and the Needs you list.",
  },
  newRepair: {
    src: `${app}/new-repair-tablet-2.webp`,
    alt: "Checking a device in, step two of four: picture boxes for Phone, Tablet, Watch, Headphones, Laptop and Computer, with a This repair summary on the right.",
  },
  newRepairPhone: {
    src: `${app}/new-repair-phone-2.webp`,
    alt: "Checking a device in on a phone, step two of four: picture boxes for Phone, Tablet, Watch, Headphones, Laptop and Computer.",
  },
  quotePhone: {
    src: `${older}/quote-phone.webp`,
    alt: "A quote on the customer's own phone, with the total, each line, and a big Approve button.",
  },
  posPhone: {
    src: `${app}/pos-phone-2.webp`,
    alt: "The POS on a phone: product pictures to tap, with the sale's total and a Pay button pinned below.",
  },
  pickupPhone: {
    src: `${app}/pickup-list-phone-2.webp`,
    alt: "The Ready for pickup list on a phone, with Create invoice, Open repair and Hand over anyway buttons on each repair.",
  },
  quote: {
    src: `${older}/quote-tablet.webp`,
    alt: "A quote as the customer sees it: the total, what the shop would do line by line with tax, and buttons to approve it or say no thanks.",
  },
  job: {
    src: `${app}/job-tablet-2.webp`,
    alt: "A repair job on a tablet: the device, the customer with Call and Text buttons, the status steps, and a big Make invoice button above Hand over anyway, Add part, Add photo, Message customer, Add note and Print.",
  },
  jobPhone: {
    src: `${app}/job-phone-2.webp`,
    alt: "The same repair job on a phone, showing Step 5 of 6, Ready for Pickup, with one big button pinned above the tab bar.",
  },
  pickup: {
    src: `${app}/pickup-list-tablet-2.webp`,
    alt: "The Ready for pickup list: two repairs, one with no invoice yet and one whose logged time is not billed yet, each with a Create invoice button.",
  },
  sell: {
    src: `${app}/pos-tablet-2.webp`,
    alt: "The POS screen: product pictures to tap on the left, and a sale with a screen assembly and a glass protector, its total and Cash, Card and Split buttons on the right.",
  },
  invoicePhone: {
    src: `${app}/invoice-phone.webp`,
    alt: "An invoice on a phone showing the amount due and a big Take payment button.",
  },
  dashboard: {
    src: `${app}/dashboard-2.webp`,
    alt: "The Shop overview: takings today and for the last seven days, money owed, and repairs on the bench by status.",
  },
  stock: {
    src: `${app}/inventory-tablet-2.webp`,
    alt: "The Stock screen: groups such as Screen guards, Screens and Batteries, each with how many are in stock, plus Running low, Orders and Suppliers.",
  },
  stockDesktop: {
    src: `${app}/inventory-desktop-2.webp`,
    alt: "The Stock screen on a desktop at the front desk: groups of parts with counts on hand, Running low, Orders and Suppliers, and an Add product button.",
  },
  assistant: {
    src: `${app}/assistant-tablet-2.webp`,
    alt: "The shop assistant open over Home: suggestions such as What's ready for pickup, Which repairs are late and How did we do today, with a box to type and a microphone button.",
  },
  // The four below are 1x captures (the PC app at 1536x1050, the web app at 1024x768) in sample mode.
  diagnosticsPc: {
    src: `${older}/diagnostics-pc-app.webp`,
    alt: "The Windows PC app reading a sample iPhone 13 over USB: Worth a look, with battery health 84% and 612 charge cycles marked Check, battery temperature marked Pass, and the battery and screen parts marked Not readable over USB.",
  },
  diagnosticsTicket: {
    src: `${app}/diagnostics-ticket.webp`,
    alt: "A repair ticket with a Phone diagnostics card listing one saved health report: an iPhone 13, All good, with counts of checks passed and not read.",
  },
  findPart: {
    src: `${app}/find-part.webp`,
    alt: "Find a part searching iPhone 13 across three suppliers: charging port, battery and screen parts, each with the supplier, its part number, a price, stock and Add to order and Add to stock buttons.",
  },
  reorder: {
    src: `${app}/reorder.webp`,
    alt: "The Reorder screen: low-stock products with a quantity and a supplier to buy each from, and draft orders grouped by supplier with a Create 2 draft orders button.",
  },
} as const;

/** Photoreal white-background product pictures from the app's built-in library. */
export const SHELF = [
  { src: "/images/products/phone.svg", label: "Phones", alt: "A smartphone" },
  { src: "/images/products/tablet.svg", label: "Tablets", alt: "A tablet" },
  { src: "/images/products/laptop.svg", label: "Laptops", alt: "A laptop" },
  { src: "/images/products/game-console.svg", label: "Consoles", alt: "A game console with a controller" },
  { src: "/images/products/television.svg", label: "TVs", alt: "A flat-screen television" },
  { src: "/images/products/drone.svg", label: "Drones", alt: "A camera drone" },
  { src: "/images/products/smartwatch.svg", label: "Watches", alt: "A smartwatch" },
  { src: "/images/products/repair-tools.svg", label: "Parts and tools", alt: "Screwdrivers, a suction cup and tweezers" },
] as const;

/** The picture the library suggests for "glass guard". */
export const GLASS_GUARD = {
  src: "/images/products/screen-protector.svg",
  alt: "A tempered glass screen protector",
} as const;
