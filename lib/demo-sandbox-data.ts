/**
 * Self-contained in-memory / browser-only sandbox data and pure state helpers
 * for the interactive `/demo` iPad workspace.
 *
 * ZERO database writes, ZERO server mutations, ZERO auth login.
 */

import { getShopTypePreset, type ShopTypeId } from "@/lib/shop-profile-ui";

export type DemoViewId = "counter" | "tickets" | "quotes_pos" | "stock" | "portal";

export type DemoTicketStatus =
  | "Checked In"
  | "In Progress"
  | "Waiting for Parts"
  | "Ready for Pickup"
  | "Picked Up";

export type DemoQuoteStatus = "NONE" | "PENDING" | "APPROVED";

export type DemoRolePreview = "OWNER" | "TECH";

export const TICKET_STATUS_FLOW: readonly DemoTicketStatus[] = [
  "Checked In",
  "In Progress",
  "Waiting for Parts",
  "Ready for Pickup",
  "Picked Up",
] as const;

export interface DemoTicket {
  id: string;
  number: string;
  device: string;
  issue: string;
  customerName: string;
  customerPhone: string;
  tech: string;
  status: DemoTicketStatus;
  priceCents: number;
  quoteStatus: DemoQuoteStatus;
  paid: boolean;
  note: string;
  dueLabel: string;
  createdAtLabel: string;
  warranty?: boolean;
}

export interface DemoPart {
  id: string;
  sku: string;
  name: string;
  category: string;
  qty: number;
  minQty: number;
  priceCents: number;
}

export interface DemoPosItem {
  id: string;
  name: string;
  category: string;
  priceCents: number;
}

export interface DemoPosCartLine {
  itemId: string;
  name: string;
  priceCents: number;
  qty: number;
}

export interface DemoRecentSale {
  id: string;
  label: string;
  totalCents: number;
  timeLabel: string;
}

export interface DemoSampleIntake {
  customerName: string;
  customerPhone: string;
  device: string;
  issue: string;
  priceDollars: string;
}

export interface DemoGuideStep {
  step: number;
  title: string;
  summary: string;
  tip: string;
  targetView: DemoViewId;
  actionLabel: string;
  openNewRepair?: boolean;
  selectFirstTicket?: boolean;
  showTechPrivacyNote?: boolean;
}

export interface DemoSandboxState {
  shopType: ShopTypeId;
  tickets: DemoTicket[];
  parts: DemoPart[];
  posItems: DemoPosItem[];
  posCart: DemoPosCartLine[];
  recentSales: DemoRecentSale[];
  nextTicketSeq: number;
}

export interface DemoComputedMetrics {
  open: number;
  checkedIn: number;
  inProgress: number;
  waitingParts: number;
  ready: number;
  unpaid: number;
  low: number;
  pendingQuotes: number;
  warranty: number;
  booked: number;
  enquiries: number;
  collectedCents: number;
}

interface ShopDataset {
  nextTicketSeq: number;
  tickets: readonly DemoTicket[];
  parts: readonly DemoPart[];
  posItems: readonly DemoPosItem[];
  sampleIntake: DemoSampleIntake;
  bookedToday: number;
  enquiriesCount: number;
  guideSteps: readonly DemoGuideStep[];
}

const SHOP_DATASETS: Record<ShopTypeId, ShopDataset> = {
  phone_tablet: {
    nextTicketSeq: 1052,
    bookedToday: 3,
    enquiriesCount: 2,
    sampleIntake: {
      customerName: "Jordan Rivera",
      customerPhone: "(512) 555-0194",
      device: "iPhone 15 Plus",
      issue: "Shattered display glass & Face ID check",
      priceDollars: "199",
    },
    tickets: [
      {
        id: "pt-1",
        number: "RH-1048",
        device: "iPhone 15 Pro",
        issue: "OLED display replacement & True Tone transfer",
        customerName: "Maya Patel",
        customerPhone: "(512) 555-0148",
        tech: "Sam",
        status: "In Progress",
        priceCents: 21900,
        quoteStatus: "APPROVED",
        paid: false,
        note: "Frame straight, waterproof seal queued for reassembly.",
        dueLabel: "Today · 3:30 PM",
        createdAtLabel: "11:10 AM",
      },
      {
        id: "pt-2",
        number: "RH-1049",
        device: "iPad Air M2",
        issue: "USB-C charge port intermittent",
        customerName: "Liam Brooks",
        customerPhone: "(512) 555-0162",
        tech: "Sam",
        status: "Checked In",
        priceCents: 14500,
        quoteStatus: "PENDING",
        paid: false,
        note: "Draws 0.12A on amp meter; awaiting customer quote approval.",
        dueLabel: "Today · 5:00 PM",
        createdAtLabel: "12:05 PM",
      },
      {
        id: "pt-3",
        number: "RH-1050",
        device: "Galaxy S24 Ultra",
        issue: "Swollen battery replacement",
        customerName: "Elena Rossi",
        customerPhone: "(512) 555-0183",
        tech: "Kai",
        status: "Ready for Pickup",
        priceCents: 11900,
        quoteStatus: "APPROVED",
        paid: true,
        note: "Fast charge & wireless coil tested 100%. Customer notified.",
        dueLabel: "Ready now",
        createdAtLabel: "9:30 AM",
      },
      {
        id: "pt-4",
        number: "RH-1051",
        device: "iPhone 14",
        issue: "Rear glass & main camera lens",
        customerName: "Devon Carter",
        customerPhone: "(512) 555-0177",
        tech: "Kai",
        status: "Waiting for Parts",
        priceCents: 16900,
        quoteStatus: "APPROVED",
        paid: false,
        note: "Midnight housing arrives tomorrow morning courier.",
        dueLabel: "Tomorrow · 11:00 AM",
        createdAtLabel: "Yesterday",
      },
    ],
    parts: [
      {
        id: "pt-p1",
        sku: "SCR-IP15P-OLED",
        name: "iPhone 15 Pro Soft OLED Panel",
        category: "Displays",
        qty: 6,
        minQty: 3,
        priceCents: 9200,
      },
      {
        id: "pt-p2",
        sku: "BAT-IP14-OEM",
        name: "iPhone 14 Battery (OEM-grade)",
        category: "Batteries",
        qty: 2,
        minQty: 4,
        priceCents: 2400,
      },
      {
        id: "pt-p3",
        sku: "PRT-IPAD-USBC",
        name: "iPad Air M2 USB-C Flex Module",
        category: "Charge Ports",
        qty: 1,
        minQty: 3,
        priceCents: 1850,
      },
      {
        id: "pt-p4",
        sku: "ACC-GLS-PRO",
        name: "Tempered Glass Pack (iPhone 15/16)",
        category: "Accessories",
        qty: 18,
        minQty: 5,
        priceCents: 450,
      },
    ],
    posItems: [
      { id: "pos-1", name: "Tempered Glass Screen Protector", category: "Protection", priceCents: 2400 },
      { id: "pos-2", name: "MagSafe Silicone Case", category: "Cases", priceCents: 3900 },
      { id: "pos-3", name: "35W Dual USB-C Fast Charger", category: "Power", priceCents: 2900 },
      { id: "pos-4", name: "Braided USB-C Cable (2m)", category: "Cables", priceCents: 1900 },
    ],
    guideSteps: [
      {
        step: 1,
        title: "Your tailored counter",
        summary:
          "Phone & Tablet shops live on walk-in speed. Your counter highlights New repair, Quick accessory sale, Ready for pickup, and screen & battery stock right up front.",
        tip: "Try switching shop types in the top bar anytime — Console & Board Lab hides retail POS completely.",
        targetView: "counter",
        actionLabel: "Show Counter",
      },
      {
        step: 2,
        title: "Check in a repair",
        summary:
          "Tap New repair inside the iPad (or click Show me below) to log a walk-in phone or tablet in seconds. Your queue and counts update immediately.",
        tip: "Use the 1-click Fill sample repair button or type your own device and customer.",
        targetView: "tickets",
        actionLabel: "Show me New repair",
        openNewRepair: true,
      },
      {
        step: 3,
        title: "Track bench progress",
        summary:
          "Click any repair ticket to inspect bench notes and move it smoothly from Checked In → In Progress → Ready for Pickup with one tap.",
        tip: "Try advancing #RH-1048 right inside the iPad and watch the status badge turn green.",
        targetView: "tickets",
        actionLabel: "Show me Repairs",
        selectFirstTicket: true,
      },
      {
        step: 4,
        title: "Customer approval & payment",
        summary:
          "Send a quote for one-tap approval on the Customer Portal, ring up walk-in cases in Counter POS, or mark a finished repair paid.",
        tip: "Role privacy built in: TECH accounts never see prices, POS, quotes, or payment screens. Toggle Tech view in the iPad header to see it live.",
        targetView: "quotes_pos",
        actionLabel: "Show me POS & Quotes",
        showTechPrivacyNote: true,
      },
      {
        step: 5,
        title: "Free explore unlocked",
        summary:
          "You're all set! Collapse this guide to expand the iPad full-width and click through Counter, Repairs, POS & Quotes, Parts Stock, and the Customer Portal.",
        tip: "Nothing is saved to a database — try anything!",
        targetView: "portal",
        actionLabel: "Preview Customer Portal",
      },
    ],
  },

  computer_laptop: {
    nextTicketSeq: 2085,
    bookedToday: 4,
    enquiriesCount: 3,
    sampleIntake: {
      customerName: "Priya Subramanian",
      customerPhone: "(512) 555-0131",
      device: "MacBook Air 15\" M2",
      issue: "Battery draining fast + fan thermal paste service",
      priceDollars: "185",
    },
    tickets: [
      {
        id: "cl-1",
        number: "RH-2081",
        device: "MacBook Pro 14\" M3",
        issue: "Liquid spill diagnostic & ultrasonic board clean",
        customerName: "Hannah Kim",
        customerPhone: "(512) 555-0124",
        tech: "Sam",
        status: "In Progress",
        priceCents: 34000,
        quoteStatus: "PENDING",
        paid: false,
        note: "Minor corrosion near trackpad flex; quote sent for keyboard + clean.",
        dueLabel: "Tomorrow · 2:00 PM",
        createdAtLabel: "10:15 AM",
      },
      {
        id: "cl-2",
        number: "RH-2082",
        device: "ThinkPad X1 Carbon",
        issue: "1TB NVMe upgrade + OS image migration",
        customerName: "David Okafor",
        customerPhone: "(512) 555-0155",
        tech: "Kai",
        status: "Ready for Pickup",
        priceCents: 21500,
        quoteStatus: "APPROVED",
        paid: true,
        note: "BitLocker verified, all user docs cloned and stress-tested.",
        dueLabel: "Ready now",
        createdAtLabel: "Yesterday",
      },
      {
        id: "cl-3",
        number: "RH-2083",
        device: "Dell XPS 15 9530",
        issue: "Swollen battery & right display hinge rebuild",
        customerName: "Sofia Alvarez",
        customerPhone: "(512) 555-0190",
        tech: "Sam",
        status: "Waiting for Parts",
        priceCents: 19500,
        quoteStatus: "APPROVED",
        paid: false,
        note: "OEM 86Wh battery + palmrest ordered via vendor PO #412.",
        dueLabel: "Thu · 4:00 PM",
        createdAtLabel: "2 days ago",
      },
      {
        id: "cl-4",
        number: "RH-2084",
        device: "Custom Ryzen Desktop",
        issue: "No POST — PSU rail & DDR5 bench test",
        customerName: "Tyler Reed",
        customerPhone: "(512) 555-0117",
        tech: "Kai",
        status: "Checked In",
        priceCents: 9500,
        quoteStatus: "NONE",
        paid: false,
        note: "Diagnostic fee approved at drop-off; queued on Bench 3.",
        dueLabel: "Today · 5:30 PM",
        createdAtLabel: "1:05 PM",
      },
    ],
    parts: [
      {
        id: "cl-p1",
        sku: "SSD-NVME-1TB",
        name: "1TB NVMe PCIe Gen4 SSD",
        category: "Storage",
        qty: 5,
        minQty: 3,
        priceCents: 7800,
      },
      {
        id: "cl-p2",
        sku: "BAT-MBP14-A2918",
        name: "MacBook Pro 14\" Battery (A2918)",
        category: "Batteries",
        qty: 1,
        minQty: 3,
        priceCents: 6800,
      },
      {
        id: "cl-p3",
        sku: "RAM-DDR5-16G",
        name: "16GB DDR5-5600 SO-DIMM",
        category: "Memory",
        qty: 8,
        minQty: 4,
        priceCents: 4900,
      },
      {
        id: "cl-p4",
        sku: "THM-PASTE-4G",
        name: "High-Conductivity Thermal Paste 4g",
        category: "Consumables",
        qty: 2,
        minQty: 4,
        priceCents: 1200,
      },
    ],
    posItems: [],
    guideSteps: [
      {
        step: 1,
        title: "Your tailored counter",
        summary:
          "Computer & Laptop shops center on diagnostics, quotes, and bench work — not walk-in retail accessories. Counter POS stays tucked away so Quotes, Bench queue, and Parts ordering lead.",
        tip: "Notice the sidebar switched from Sales to Quotes and Repairs to Bench automatically.",
        targetView: "counter",
        actionLabel: "Show Counter",
      },
      {
        step: 2,
        title: "Check in a repair",
        summary:
          "Click New diagnostic inside the iPad (or Show me below) to log a laptop or desktop drop-off with fault notes and an estimated diagnostic price.",
        tip: "Every new ticket appears live in your Bench queue with zero database writes.",
        targetView: "tickets",
        actionLabel: "Show me New diagnostic",
        openNewRepair: true,
      },
      {
        step: 3,
        title: "Track bench progress",
        summary:
          "Open any machine on the bench to review diagnostic notes and advance it from Checked In → In Progress → Waiting for Parts → Ready for Pickup.",
        tip: "Try advancing #RH-2081 or #RH-2084 and watch the Counter counts update live.",
        targetView: "tickets",
        actionLabel: "Show me Bench queue",
        selectFirstTicket: true,
      },
      {
        step: 4,
        title: "Customer approval & payment",
        summary:
          "Send parts & labour estimates before ordering hardware, let clients approve from their phone, and collect invoices on pickup.",
        tip: "Strict role privacy: TECH staff never see quotes, prices, or payment screens. Toggle Tech view in the iPad header to verify.",
        targetView: "quotes_pos",
        actionLabel: "Show me Quotes & Pay",
        showTechPrivacyNote: true,
      },
      {
        step: 5,
        title: "Free explore unlocked",
        summary:
          "Collapse this guide to explore the full-size iPad freely — test approving a quote on the Customer Portal, restocking SSDs, or switching to another shop type.",
        tip: "Nothing is saved to a database — try anything!",
        targetView: "portal",
        actionLabel: "Preview Customer Portal",
      },
    ],
  },

  console_microsoldering: {
    nextTicketSeq: 3018,
    bookedToday: 1,
    enquiriesCount: 5,
    sampleIntake: {
      customerName: "Ethan Morales",
      customerPhone: "(512) 555-0166",
      device: "PlayStation 5 Slim",
      issue: "Bent HDMI pins — hot-air port replacement & trace check",
      priceDollars: "155",
    },
    tickets: [
      {
        id: "cm-1",
        number: "RH-3014",
        device: "PlayStation 5",
        issue: "HDMI 2.1 port & MN864739 retimer IC swap",
        customerName: "Marcus Chen",
        customerPhone: "(512) 555-0141",
        tech: "Sam",
        status: "In Progress",
        priceCents: 16500,
        quoteStatus: "APPROVED",
        paid: false,
        note: "Scope check: 2 lifted pads bridged with 0.1mm jumper wire, diode readings nominal.",
        dueLabel: "Today · 4:30 PM",
        createdAtLabel: "9:50 AM",
      },
      {
        id: "cm-2",
        number: "RH-3015",
        device: "Nintendo Switch OLED",
        issue: "M92T36 charging IC & USB-C port",
        customerName: "Chloe Bennett",
        customerPhone: "(512) 555-0173",
        tech: "Sam",
        status: "Waiting for Parts",
        priceCents: 12500,
        quoteStatus: "PENDING",
        paid: false,
        note: "Short on 3.3V cap cleared; awaiting customer approval on M92T36 + port.",
        dueLabel: "Tomorrow",
        createdAtLabel: "Yesterday",
      },
      {
        id: "cm-3",
        number: "RH-3016",
        device: "Xbox Series X",
        issue: "No power — 12V rail short diagnosis (Mail-in)",
        customerName: "Noah Wright",
        customerPhone: "(512) 555-0188",
        tech: "Kai",
        status: "Checked In",
        priceCents: 18500,
        quoteStatus: "PENDING",
        paid: false,
        note: "Mail-in parcel received intact. Thermal cam check queued on Scope 2.",
        dueLabel: "Wed · 3:00 PM",
        createdAtLabel: "11:40 AM",
      },
      {
        id: "cm-4",
        number: "RH-3017",
        device: "RTX 4080 GPU",
        issue: "Melted 12VHPWR connector replacement",
        customerName: "Priya Nair",
        customerPhone: "(512) 555-0139",
        tech: "Kai",
        status: "Ready for Pickup",
        priceCents: 21000,
        quoteStatus: "APPROVED",
        paid: true,
        note: "New 16-pin header soldered, 45-min FurMark burn-in passed at 68C.",
        dueLabel: "Ready to ship",
        createdAtLabel: "2 days ago",
      },
    ],
    parts: [
      {
        id: "cm-p1",
        sku: "IC-PS5-HDMI21",
        name: "PS5 HDMI 2.1 Port (OEM)",
        category: "Ports",
        qty: 14,
        minQty: 5,
        priceCents: 900,
      },
      {
        id: "cm-p2",
        sku: "IC-MN864739",
        name: "Panasonic MN864739 Retimer IC",
        category: "ICs",
        qty: 2,
        minQty: 5,
        priceCents: 1850,
      },
      {
        id: "cm-p3",
        sku: "IC-M92T36",
        name: "Switch M92T36 Power Control IC",
        category: "ICs",
        qty: 1,
        minQty: 4,
        priceCents: 1100,
      },
      {
        id: "cm-p4",
        sku: "FLX-NC559-10",
        name: "Amtech NC-559 Tacky Flux 10cc",
        category: "Bench Supplies",
        qty: 6,
        minQty: 3,
        priceCents: 1800,
      },
    ],
    posItems: [],
    guideSteps: [
      {
        step: 1,
        title: "Your tailored counter",
        summary:
          "Zero retail clutter. Console & Micro-soldering replaces walk-in POS with a board-level bench queue, waiting-on-parts tracker for backordered ICs, and mail-in intake.",
        tip: "Your sidebar focuses on Counter, Bench, Quotes, Components, and the Customer Portal.",
        targetView: "counter",
        actionLabel: "Show Counter",
      },
      {
        step: 2,
        title: "Check in a repair",
        summary:
          "Click Log board / console (or Show me below) to check in a PS5, Switch, or GPU with fault details and microscope intake notes.",
        tip: "Works smoothly for both walk-in drop-offs and mail-in parcels.",
        targetView: "tickets",
        actionLabel: "Show me Log board",
        openNewRepair: true,
      },
      {
        step: 3,
        title: "Track bench progress",
        summary:
          "Click any board ticket to review scope readings and advance status from Checked In → In Progress → Waiting for Parts → Ready for Pickup.",
        tip: "Try moving #RH-3014 (PS5 HDMI + retimer) to Ready for Pickup right inside the iPad.",
        targetView: "tickets",
        actionLabel: "Show me Bench queue",
        selectFirstTicket: true,
      },
      {
        step: 4,
        title: "Customer approval & payment",
        summary:
          "Get board-level quotes approved before pulling chips, then collect payment online before return shipping or counter handoff.",
        tip: "TECH bench accounts never see money, quote totals, or invoices. Toggle Tech view in the iPad top bar to see the bench-only view.",
        targetView: "quotes_pos",
        actionLabel: "Show me Board Quotes",
        showTechPrivacyNote: true,
      },
      {
        step: 5,
        title: "Free explore unlocked",
        summary:
          "You're ready to explore freely! Collapse this guide to expand the iPad and test restocking retimer ICs, approving a mail-in quote, or comparing shop types.",
        tip: "Nothing is saved to a database — try anything!",
        targetView: "portal",
        actionLabel: "Preview Customer Portal",
      },
    ],
  },

  tv_electronics: {
    nextTicketSeq: 4026,
    bookedToday: 5,
    enquiriesCount: 2,
    sampleIntake: {
      customerName: "Carmen Delgado",
      customerPhone: "(512) 555-0152",
      device: "LG C4 55\" OLED TV",
      issue: "Standby red LED blinks 3x — power board diagnosis",
      priceDollars: "275",
    },
    tickets: [
      {
        id: "tv-1",
        number: "RH-4022",
        device: "LG C3 65\" OLED TV",
        issue: "Power supply board failure — Bay 2",
        customerName: "Robert Diaz",
        customerPhone: "(512) 555-0129",
        tech: "Sam",
        status: "In Progress",
        priceCents: 32000,
        quoteStatus: "APPROVED",
        paid: false,
        note: "Replacement PSU installed; running 2-hour thermal soak test in Bay 2.",
        dueLabel: "Today · 4:00 PM",
        createdAtLabel: "9:15 AM",
        warranty: false,
      },
      {
        id: "tv-2",
        number: "RH-4023",
        device: "Samsung 75\" QLED TV",
        issue: "Backlight LED strip replacement — Bay 4",
        customerName: "Grace Park",
        customerPhone: "(512) 555-0168",
        tech: "Kai",
        status: "Waiting for Parts",
        priceCents: 26500,
        quoteStatus: "PENDING",
        paid: false,
        note: "Bottom-half dim zone verified; estimate sent for full 6-strip LED kit.",
        dueLabel: "Fri · 1:00 PM",
        createdAtLabel: "Yesterday",
        warranty: false,
      },
      {
        id: "tv-3",
        number: "RH-4024",
        device: "Denon AVR-X3800H Receiver",
        issue: "HDMI board intermittent audio cutout",
        customerName: "Omar Hassan",
        customerPhone: "(512) 555-0144",
        tech: "Sam",
        status: "Checked In",
        priceCents: 17500,
        quoteStatus: "PENDING",
        paid: false,
        note: "Scheduled 11:00 AM drop-off completed; HDMI daughterboard queued.",
        dueLabel: "Tomorrow · 3:00 PM",
        createdAtLabel: "11:05 AM",
        warranty: true,
      },
      {
        id: "tv-4",
        number: "RH-4025",
        device: "Sony Bravia 55\" 4K TV",
        issue: "T-Con board swap — Warranty Bay 1",
        customerName: "Linda Cho",
        customerPhone: "(512) 555-0181",
        tech: "Kai",
        status: "Ready for Pickup",
        priceCents: 24000,
        quoteStatus: "APPROVED",
        paid: true,
        note: "Color calibration & HDMI 1-4 verified. Clear Bay 1 at customer arrival.",
        dueLabel: "Ready for load-out",
        createdAtLabel: "2 days ago",
        warranty: true,
      },
    ],
    parts: [
      {
        id: "tv-p1",
        sku: "PSU-LGC3-65",
        name: "LG 65\" OLED Power Supply PCB",
        category: "Boards",
        qty: 2,
        minQty: 2,
        priceCents: 11500,
      },
      {
        id: "tv-p2",
        sku: "LED-SAM75-KIT",
        name: "Samsung 75\" Backlight Strip Set",
        category: "Backlights",
        qty: 1,
        minQty: 3,
        priceCents: 6400,
      },
      {
        id: "tv-p3",
        sku: "CAP-NICH-470",
        name: "Nichicon 470uF 35V Capacitor Pack",
        category: "Components",
        qty: 12,
        minQty: 4,
        priceCents: 1400,
      },
      {
        id: "tv-p4",
        sku: "TCN-SNY55-4K",
        name: "Sony Bravia 55\" T-Con Board",
        category: "Boards",
        qty: 1,
        minQty: 2,
        priceCents: 5200,
      },
    ],
    posItems: [],
    guideSteps: [
      {
        step: 1,
        title: "Your tailored counter",
        summary:
          "TV & General Electronics prioritizes scheduled drop-offs, bulky-item bay tracking, warranty jobs, and board/panel estimates — keeping retail POS out of your way.",
        tip: "Notice the status strip tracks Booked today, Warranty jobs, Estimates open, and Ready handoff.",
        targetView: "counter",
        actionLabel: "Show Counter",
      },
      {
        step: 2,
        title: "Check in a repair",
        summary:
          "Click New drop-off inside the iPad (or Show me below) to log a TV, audio receiver, or appliance with bay notes and a starting estimate.",
        tip: "Everything runs in your browser — zero database writes.",
        targetView: "tickets",
        actionLabel: "Show me New drop-off",
        openNewRepair: true,
      },
      {
        step: 3,
        title: "Track bench progress",
        summary:
          "Tap any unit in your queue to check bay notes and move it from Checked In → In Progress → Ready for Pickup so bulky bays clear quickly.",
        tip: "Try advancing #RH-4022 (LG C3 65\") to Ready for Pickup to see live handoff counts update.",
        targetView: "tickets",
        actionLabel: "Show me Repairs",
        selectFirstTicket: true,
      },
      {
        step: 4,
        title: "Customer approval & payment",
        summary:
          "Get power-board or backlight estimates approved before ordering bulky parts, and collect balances before loading out.",
        tip: "TECH staff never see invoices, estimates, or payment buttons. Toggle Tech view in the iPad top bar to see it in action.",
        targetView: "quotes_pos",
        actionLabel: "Show me Estimates & Pay",
        showTechPrivacyNote: true,
      },
      {
        step: 5,
        title: "Free explore unlocked",
        summary:
          "Collapse this guide to open the iPad full-width and try every screen freely — restock LED strips, approve a quote on the Customer Portal, or switch shop types.",
        tip: "Nothing is saved to a database — try anything!",
        targetView: "portal",
        actionLabel: "Preview Customer Portal",
      },
    ],
  },
};

export function createInitialSandboxState(shopType: ShopTypeId): DemoSandboxState {
  const dataset = SHOP_DATASETS[shopType] ?? SHOP_DATASETS.phone_tablet;
  return {
    shopType,
    tickets: dataset.tickets.map((t) => ({ ...t })),
    parts: dataset.parts.map((p) => ({ ...p })),
    posItems: dataset.posItems.map((i) => ({ ...i })),
    posCart: [],
    recentSales: [],
    nextTicketSeq: dataset.nextTicketSeq,
  };
}

export function getSampleIntakeForShopType(shopType: ShopTypeId): DemoSampleIntake {
  return (SHOP_DATASETS[shopType] ?? SHOP_DATASETS.phone_tablet).sampleIntake;
}

export function getGuideStepsForShopType(shopType: ShopTypeId): readonly DemoGuideStep[] {
  return (SHOP_DATASETS[shopType] ?? SHOP_DATASETS.phone_tablet).guideSteps;
}

export function computeDemoMetrics(state: DemoSandboxState): DemoComputedMetrics {
  const dataset = SHOP_DATASETS[state.shopType] ?? SHOP_DATASETS.phone_tablet;
  let open = 0;
  let checkedIn = 0;
  let inProgress = 0;
  let waitingParts = 0;
  let ready = 0;
  let unpaid = 0;
  let pendingQuotes = 0;
  let warranty = 0;
  let collectedCents = 0;

  for (const t of state.tickets) {
    if (t.status !== "Picked Up") open += 1;
    if (t.status === "Checked In") checkedIn += 1;
    if (t.status === "In Progress") inProgress += 1;
    if (t.status === "Waiting for Parts") waitingParts += 1;
    if (t.status === "Ready for Pickup") ready += 1;
    if (!t.paid && t.status !== "Checked In") unpaid += 1;
    if (t.quoteStatus === "PENDING") pendingQuotes += 1;
    if (t.warranty && t.status !== "Picked Up") warranty += 1;
    if (t.paid) collectedCents += t.priceCents;
  }

  for (const sale of state.recentSales) {
    collectedCents += sale.totalCents;
  }

  const low = state.parts.filter((p) => p.qty <= p.minQty).length;

  return {
    open,
    checkedIn,
    inProgress,
    waitingParts,
    ready,
    unpaid,
    low,
    pendingQuotes,
    warranty,
    booked: dataset.bookedToday,
    enquiries: dataset.enquiriesCount,
    collectedCents,
  };
}

export function nextTicketStatus(status: DemoTicketStatus): DemoTicketStatus {
  const idx = TICKET_STATUS_FLOW.indexOf(status);
  if (idx < 0 || idx >= TICKET_STATUS_FLOW.length - 1) return "Picked Up";
  return TICKET_STATUS_FLOW[idx + 1];
}

export function createSandboxTicket(
  state: DemoSandboxState,
  input: {
    customerName: string;
    customerPhone?: string;
    device: string;
    issue: string;
    priceDollars?: string;
  },
): { state: DemoSandboxState; created: DemoTicket } {
  const parsedPrice = Number.parseFloat((input.priceDollars ?? "").replace(/[^0-9.]/g, ""));
  const priceCents =
    Number.isFinite(parsedPrice) && parsedPrice >= 0
      ? Math.round(parsedPrice * 100)
      : 14900;
  const seq = state.nextTicketSeq;
  const created: DemoTicket = {
    id: `sandbox-${state.shopType}-${seq}`,
    number: `RH-${seq}`,
    device: input.device.trim() || "Customer Device",
    issue: input.issue.trim() || "Bench diagnostic & repair",
    customerName: input.customerName.trim() || "Walk-in Customer",
    customerPhone: input.customerPhone?.trim() || "(512) 555-0199",
    tech: "Sam",
    status: "Checked In",
    priceCents,
    quoteStatus: priceCents > 0 ? "PENDING" : "NONE",
    paid: false,
    note: `Checked in live via ${getShopTypePreset(state.shopType).shortName} sandbox counter.`,
    dueLabel: "Today · 5:30 PM",
    createdAtLabel: "Just now",
  };

  return {
    created,
    state: {
      ...state,
      nextTicketSeq: seq + 1,
      tickets: [created, ...state.tickets],
    },
  };
}

export function advanceSandboxTicket(
  state: DemoSandboxState,
  ticketId: string,
  explicitStatus?: DemoTicketStatus,
): DemoSandboxState {
  return {
    ...state,
    tickets: state.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const next = explicitStatus ?? nextTicketStatus(t.status);
      return {
        ...t,
        status: next,
        dueLabel:
          next === "Ready for Pickup"
            ? "Ready now"
            : next === "Picked Up"
              ? "Handed back"
              : t.dueLabel,
      };
    }),
  };
}

export function approveSandboxQuote(
  state: DemoSandboxState,
  ticketId: string,
): DemoSandboxState {
  return {
    ...state,
    tickets: state.tickets.map((t) =>
      t.id === ticketId
        ? {
            ...t,
            quoteStatus: "APPROVED",
            status: t.status === "Checked In" ? "In Progress" : t.status,
          }
        : t,
    ),
  };
}

export function markSandboxTicketPaid(
  state: DemoSandboxState,
  ticketId: string,
): DemoSandboxState {
  return {
    ...state,
    tickets: state.tickets.map((t) =>
      t.id === ticketId
        ? {
            ...t,
            paid: true,
            quoteStatus: t.quoteStatus === "PENDING" ? "APPROVED" : t.quoteStatus,
          }
        : t,
    ),
  };
}

export function adjustSandboxPartQty(
  state: DemoSandboxState,
  partId: string,
  delta: number,
): DemoSandboxState {
  return {
    ...state,
    parts: state.parts.map((p) =>
      p.id === partId ? { ...p, qty: Math.max(0, p.qty + delta) } : p,
    ),
  };
}

export function addSandboxPosItem(
  state: DemoSandboxState,
  itemId: string,
): DemoSandboxState {
  const item = state.posItems.find((i) => i.id === itemId);
  if (!item) return state;
  const existing = state.posCart.find((l) => l.itemId === itemId);
  if (existing) {
    return {
      ...state,
      posCart: state.posCart.map((l) =>
        l.itemId === itemId ? { ...l, qty: l.qty + 1 } : l,
      ),
    };
  }
  return {
    ...state,
    posCart: [
      ...state.posCart,
      { itemId: item.id, name: item.name, priceCents: item.priceCents, qty: 1 },
    ],
  };
}

export function decrementSandboxPosItem(
  state: DemoSandboxState,
  itemId: string,
): DemoSandboxState {
  return {
    ...state,
    posCart: state.posCart
      .map((l) => (l.itemId === itemId ? { ...l, qty: l.qty - 1 } : l))
      .filter((l) => l.qty > 0),
  };
}

export function checkoutSandboxPosCart(state: DemoSandboxState): {
  state: DemoSandboxState;
  totalCents: number;
  itemCount: number;
} {
  if (state.posCart.length === 0) {
    return { state, totalCents: 0, itemCount: 0 };
  }
  const subtotal = state.posCart.reduce((acc, l) => acc + l.priceCents * l.qty, 0);
  const itemCount = state.posCart.reduce((acc, l) => acc + l.qty, 0);
  const sale: DemoRecentSale = {
    id: `sale-${Date.now()}-${state.recentSales.length + 1}`,
    label: `${itemCount} ${itemCount === 1 ? "accessory" : "accessories"} · Quick POS`,
    totalCents: subtotal,
    timeLabel: "Just now",
  };
  return {
    totalCents: subtotal,
    itemCount,
    state: {
      ...state,
      posCart: [],
      recentSales: [sale, ...state.recentSales],
    },
  };
}

export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
