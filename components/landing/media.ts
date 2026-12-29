/**
 * Every picture on the website, in one place: where the file is and what it
 * shows. Files live in public/. The screenshots are captured from the running
 * app (tablet 1024x768 @2x, phone 390x844 @3x) with the fictional "Demo Repair
 * Shop" data, so nothing here is a real customer.
 *
 * public/marketing/app/dashboard.webp is the Shop overview and is re-captured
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
 * Photographs of a repair bench, made for this site with an image generator:
 * one set in one light, with the blue mat and the yellow tag in every picture.
 * They show the kind of work, never a real shop, customer or member of staff
 * (the people do not exist), so do not caption them as one, name them or put a
 * quote beside them. The tablet in `counter` shows the real Home
 * screen of the demo shop.
 */
const photos = "/marketing/photos";
const people = "/marketing/people";
export type Photo = { src: string; alt: string; width: number; height: number };
export const PHOTOS = {
  counter: { src: `${photos}/counter-app.webp`, width: 2600, height: 1733, alt: "A phone is handed across a white repair counter, beside a tablet showing the Repairs helper Home screen." },
  phoneRepair: { src: `${photos}/phone-repair.webp`, width: 1536, height: 1024, alt: "Gloved hands lift the screen off an opened phone on a blue repair mat, next to tiny screws, tweezers and a yellow tag." },
  laptopRepair: { src: `${photos}/laptop-repair.webp`, width: 1536, height: 1024, alt: "Hands undo a screw inside an open laptop on a blue repair mat." },
  consoleRepair: { src: `${photos}/console-repair.webp`, width: 1536, height: 1024, alt: "Hands brush dust from the fan of an opened game console, with its controller beside it." },
  boardRepair: { src: `${photos}/board-repair.webp`, width: 1536, height: 1024, alt: "Both hands busy soldering a small circuit board under a bench microscope." },
  devices: { src: `${photos}/devices.webp`, width: 1672, height: 941, alt: "A laptop, tablet, phone, game controller, watch, earbuds and repair tools laid out on blue, with one yellow tag." },
  parts: { src: `${photos}/parts.webp`, width: 1536, height: 1024, alt: "A drawer of phone screens and batteries pulled out of a wall of small parts drawers." },
  payment: { src: `${photos}/payment.webp`, width: 1536, height: 1024, alt: "A card held to a small card reader on the counter, beside a repaired phone with a yellow tag." },
  handover: { src: `${photos}/handover.webp`, width: 1122, height: 1402, alt: "A white paper bag with a yellow tag is handed over the counter." },
  // People, from one second shoot: the same three staff appear in heroPeople, team and their own portraits.
  heroPeople: { src: `${people}/hero-wide.webp`, width: 1672, height: 941, alt: "A repair shop worker hands a repaired phone to a smiling customer across the counter, with a technician at the bench behind." },
  team: { src: `${people}/team-wide.webp`, width: 1672, height: 941, alt: "Three repair shop staff in aprons laughing together behind the counter." },
  technician: { src: `${people}/technician.webp`, width: 1122, height: 1402, alt: "A technician with safety glasses pushed up on her head, holding a small screwdriver over an opened phone." },
  frontDesk: { src: `${people}/frontdesk.webp`, width: 1122, height: 1402, alt: "A front desk worker laughing as he hands over a paper bag with a yellow tag." },
  owner: { src: `${people}/owner.webp`, width: 1122, height: 1402, alt: "A shop owner leaning on the counter with a tablet in her hand." },
  customer: { src: `${people}/customer-phone.webp`, width: 1122, height: 1402, alt: "A man on a city bench smiling at his phone, about to tap it." },
  payLaugh: { src: `${people}/pay-laugh.webp`, width: 1536, height: 1024, alt: "A customer taps a card on a small reader while sharing a joke with the shop worker." },
  askAloud: { src: `${people}/ask-aloud.webp`, width: 1536, height: 1024, alt: "A technician with both gloved hands busy soldering turns his head to talk to a tablet beside him." },
  stockShelf: { src: `${people}/stock-shelf.webp`, width: 1536, height: 1024, alt: "A worker with a tablet pulls a clear drawer of phone screens out of a wall of parts drawers." },
} as const satisfies Record<string, Photo>;

export const SHOTS = {
  home: {
    src: `${app}/home-tablet.webp`,
    alt: "The Home screen on a counter tablet: New repair, New sale and today's money on a blue panel, a Needs you list with counts, and picture boxes for Repairs, Pickup and pay, Take payment, Add customer, Find customer and Appointments.",
  },
  homePhone: {
    src: `${app}/home-phone.webp`,
    alt: "The same Home screen on a phone: today's takings and what is owed on a blue band, New repair and New sale side by side, and the Needs you list.",
  },
  newRepair: {
    src: `${app}/new-repair-tablet.webp`,
    alt: "Checking a device in, step two of four: picture boxes for Phone, Tablet, Watch, Headphones, Laptop and Computer, with a This repair summary on the right.",
  },
  newRepairPhone: {
    src: `${app}/new-repair-phone.webp`,
    alt: "Checking a device in on a phone, step two of four: picture boxes for Phone, Tablet, Watch, Headphones, Laptop and Computer.",
  },
  quotePhone: {
    src: `${older}/quote-phone.webp`,
    alt: "A quote on the customer's own phone, with the total, each line, and a big Approve button.",
  },
  posPhone: {
    src: `${app}/pos-phone.webp`,
    alt: "The POS on a phone: product pictures to tap, with the sale's total and a Pay button pinned below.",
  },
  pickupPhone: {
    src: `${app}/pickup-list-phone.webp`,
    alt: "The Ready for pickup list on a phone, with Create invoice, Open repair and Hand over anyway buttons on each repair.",
  },
  quote: {
    src: `${older}/quote-tablet.webp`,
    alt: "A quote as the customer sees it: the total, what the shop would do line by line with tax, and buttons to approve it or say no thanks.",
  },
  job: {
    src: `${app}/job-tablet.webp`,
    alt: "A repair job on a tablet: the device, the customer with Call and Text buttons, the status steps, and a big Make invoice button above Hand over anyway, Add part, Add photo, Message customer, Add note and Print.",
  },
  jobPhone: {
    src: `${app}/job-phone.webp`,
    alt: "The same repair job on a phone, showing Step 5 of 6, Ready for Pickup, with one big button pinned above the tab bar.",
  },
  pickup: {
    src: `${app}/pickup-list-tablet.webp`,
    alt: "The Ready for pickup list: two repairs, one with no invoice yet and one whose logged time is not billed yet, each with a Create invoice button.",
  },
  sell: {
    src: `${app}/pos-tablet.webp`,
    alt: "The POS screen: product pictures to tap on the left, and a sale with a screen assembly and a glass protector, its total and Cash, Card and Split buttons on the right.",
  },
  invoicePhone: {
    src: `${app}/invoice-phone.webp`,
    alt: "An invoice on a phone showing the amount due and a big Take payment button.",
  },
  dashboard: {
    src: `${app}/dashboard.webp`,
    alt: "The Shop overview: takings today and for the last seven days, money owed, and repairs on the bench by status.",
  },
  stock: {
    src: `${app}/inventory-tablet.webp`,
    alt: "The Stock screen: groups such as Screen guards, Screens and Batteries, each with how many are in stock, plus Running low, Orders and Suppliers.",
  },
  stockDesktop: {
    src: `${app}/inventory-desktop.webp`,
    alt: "The Stock screen on a desktop at the front desk: groups of parts with counts on hand, Running low, Orders and Suppliers, and an Add product button.",
  },
  assistant: {
    src: `${app}/assistant-tablet.webp`,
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
  { src: "/images/products/phone.webp", label: "Phones", alt: "A smartphone" },
  { src: "/images/products/tablet.webp", label: "Tablets", alt: "A tablet" },
  { src: "/images/products/laptop.webp", label: "Laptops", alt: "A laptop" },
  { src: "/images/products/game-console.webp", label: "Consoles", alt: "A game console with a controller" },
  { src: "/images/products/television.webp", label: "TVs", alt: "A flat-screen television" },
  { src: "/images/products/drone.webp", label: "Drones", alt: "A camera drone" },
  { src: "/images/products/smartwatch.webp", label: "Watches", alt: "A smartwatch" },
  { src: "/images/products/repair-tools.webp", label: "Parts and tools", alt: "Screwdrivers, a suction cup and tweezers" },
] as const;

/** The picture the library suggests for "glass guard". */
export const GLASS_GUARD = {
  src: "/images/products/screen-protector.webp",
  alt: "A tempered glass screen protector",
} as const;
