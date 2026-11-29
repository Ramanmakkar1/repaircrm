/**
 * The landing-page demo: "One repair, start to finish".
 *
 * Pure data + a pure reducer — no React, no network, no database. The mock
 * app inside the iPad, the customer's phone and the tap-along guide all read
 * from this one state, so the guide can never drift from what is on screen.
 *
 * The workflow mirrors the real product (see docs/demo-walkthrough.md):
 * check in → text the quote → customer approves on their phone → Start repair
 * (part comes off stock) → Mark ready (customer texted) → Take payment →
 * Hand over. Real status names stay in the data; visitors see the 5 stages.
 */

import {
  getShopTypePreset,
  SHOP_TYPE_IDS,
  type ShopTypeId,
} from "@/lib/shop-profile-ui";

/* ------------------------------------------------------------------ */
/* Vocabulary                                                          */
/* ------------------------------------------------------------------ */

export type StageId = "checked_in" | "approved" | "repairing" | "ready" | "collected";

/** The one set of words used by the guide map, status track, feed and recap. */
export const STAGES: readonly { id: StageId; label: string }[] = [
  { id: "checked_in", label: "Checked in" },
  { id: "approved", label: "Approved" },
  { id: "repairing", label: "Repairing" },
  { id: "ready", label: "Ready" },
  { id: "collected", label: "Collected" },
];

/** Real ticket status names (components/tickets/ticket-meta.ts). */
export type RepairStatus =
  | "New"
  | "In Progress"
  | "Waiting for Parts"
  | "Ready for Pickup"
  | "Resolved";

export type QuoteState = "draft" | "sent" | "approved";
export type PaymentMethod = "card" | "cash" | "other";
export type DemoView = "welcome" | "counter" | "repairs" | "repair" | "stock" | "sales";
export type NavView = "counter" | "repairs" | "stock" | "sales";
export type DemoRole = "owner" | "tech";
export type DeviceIcon =
  | "phone"
  | "tablet"
  | "laptop"
  | "desktop"
  | "console"
  | "handheld"
  | "tv"
  | "speaker";
export type RepairsFilter = "all" | "open" | "waiting" | "ready";

export interface DemoDevice {
  id: string;
  label: string;
  icon: DeviceIcon;
}

export interface DemoProblem {
  id: string;
  label: string;
  priceCents: number;
  partId: string;
}

export interface DemoPart {
  id: string;
  name: string;
  qty: number;
  lowAt: number;
  onOrder: number;
}

export interface DemoSaleItem {
  id: string;
  name: string;
  priceCents: number;
}

export interface ActivityEntry {
  id: string;
  text: string;
  time: string;
}

export interface DemoRepair {
  id: string;
  number: number;
  customer: string;
  customerFirst: string;
  device: string;
  deviceIcon: DeviceIcon;
  problem: string;
  priceCents: number;
  status: RepairStatus;
  quote: QuoteState;
  paid: boolean;
  method: PaymentMethod | null;
  partId: string | null;
  partUsed: boolean;
  tech: string | null;
  due: string;
  activity: ActivityEntry[];
}

export type PhoneMessageKind = "estimate" | "ready" | "receipt" | "review";

export interface PhoneMessage {
  id: string;
  kind: PhoneMessageKind;
  text: string;
  link?: string;
  repairId: string;
  time: string;
}

export type PhoneScreen = "messages" | "quote" | "confirm" | "approved";

export interface PhoneState {
  open: boolean;
  screen: PhoneScreen;
  messages: PhoneMessage[];
  banner: PhoneMessage | null;
  quoteRepairId: string | null;
}

export type DemoEventKind =
  | "shop"
  | "intake"
  | "checkedIn"
  | "quoteSent"
  | "approved"
  | "started"
  | "ready"
  | "paid"
  | "collected"
  | "ordered"
  | "received"
  | "resumed"
  | "role"
  | "cart"
  | "sale";

export interface DemoState {
  shopType: ShopTypeId | null;
  view: DemoView;
  role: DemoRole;
  repairs: DemoRepair[];
  parts: DemoPart[];
  selectedRepairId: string | null;
  storyRepairId: string | null;
  intake: { open: boolean; deviceId: string | null; problemId: string | null };
  paymentOpen: boolean;
  phone: PhoneState;
  cart: { itemId: string; qty: number }[];
  saleCheckout: boolean;
  sales: { id: string; totalCents: number; items: number; method: PaymentMethod }[];
  resumeOffer: string | null;
  repairsFilter: RepairsFilter;
  techSeen: boolean;
  /** Sales count when the quick-sale extra began, so it can be replayed. */
  saleBaseline: number;
  nextNumber: number;
  /** Minutes since midnight on the mock clock. */
  clock: number;
  seq: number;
  lastEvent: { kind: DemoEventKind; seq: number } | null;
}

/* ------------------------------------------------------------------ */
/* Per-shop presets                                                    */
/* ------------------------------------------------------------------ */

interface SeedRepair {
  number: number;
  customer: string;
  deviceId: string;
  problemId: string;
  status: RepairStatus;
  tech: string | null;
  due: string;
}

export interface StoryPreset {
  shopType: ShopTypeId;
  shopName: string;
  /** Short line for the "What do you fix?" tile. */
  tileLine: string;
  ownerName: string;
  techName: string;
  customer: { name: string; first: string; phone: string; note: string };
  devices: readonly DemoDevice[];
  problems: readonly DemoProblem[];
  storyPick: { deviceId: string; problemId: string };
  parts: readonly DemoPart[];
  /** Part that repair #1049 is waiting on (stock 0) — used by the "Order a part" extra. */
  waitingPartId: string;
  seeds: readonly SeedRepair[];
  saleItems: readonly DemoSaleItem[];
  takingsBaseCents: number;
  labels: {
    primary: string;
    primarySub: string;
    secondary: string;
    secondarySub: string;
    repairs: string;
    stock: string;
    sales: string | null;
  };
}

const C = (dollars: number) => Math.round(dollars * 100);

function buildPreset(
  shopType: ShopTypeId,
  data: Omit<StoryPreset, "shopType" | "shopName" | "labels" | "ownerName"> & {
    salesLabel?: string;
  },
): StoryPreset {
  const preset = getShopTypePreset(shopType);
  const nav = (key: string, fallback: string) =>
    preset.coreNav.find((n) => n.key === key)?.label ?? fallback;
  // The short label ("Parts" rather than "Components") fits the iPad rail and
  // is the same word the real phone tab bar uses.
  const navShort = (key: string, fallback: string) =>
    preset.coreNav.find((n) => n.key === key)?.shortLabel ?? fallback;
  const { salesLabel, ...rest } = data;
  return {
    ...rest,
    shopType,
    shopName: preset.demoShopName,
    ownerName: "Alex",
    labels: {
      primary: preset.primaryAction.label,
      primarySub: preset.primaryAction.subtitle,
      secondary: preset.secondaryAction.label,
      secondarySub: preset.secondaryAction.subtitle,
      repairs: nav("repairs", "Repairs"),
      stock: navShort("stock", "Stock"),
      sales: data.saleItems.length > 0 ? (salesLabel ?? nav("sales", "Sales")) : null,
    },
  };
}

export const STORY_PRESETS: Record<ShopTypeId, StoryPreset> = {
  phone_tablet: buildPreset("phone_tablet", {
    tileLine: "Screens, batteries, charge ports",
    techName: "Sam",
    customer: {
      name: "Jordan Rivera",
      first: "Jordan",
      phone: "(512) 555-0194",
      note: "Returning customer · 2 past repairs",
    },
    devices: [
      { id: "iphone15", label: "iPhone 15", icon: "phone" },
      { id: "galaxy", label: "Galaxy S24", icon: "phone" },
      { id: "ipadair", label: "iPad Air", icon: "tablet" },
      { id: "pixel", label: "Pixel 8", icon: "phone" },
    ],
    problems: [
      { id: "screen", label: "Cracked screen", priceCents: C(189), partId: "oled" },
      { id: "battery", label: "Battery drains fast", priceCents: C(89), partId: "battery" },
      { id: "port", label: "Won't charge", priceCents: C(79), partId: "port" },
      { id: "camera", label: "Blurry camera", priceCents: C(119), partId: "camera" },
    ],
    storyPick: { deviceId: "iphone15", problemId: "screen" },
    parts: [
      { id: "oled", name: "OLED screen", qty: 6, lowAt: 2, onOrder: 0 },
      { id: "battery", name: "Battery", qty: 14, lowAt: 4, onOrder: 0 },
      { id: "port", name: "Charging port", qty: 0, lowAt: 2, onOrder: 0 },
      { id: "camera", name: "Rear camera", qty: 3, lowAt: 2, onOrder: 0 },
    ],
    waitingPartId: "port",
    seeds: [
      { number: 1049, customer: "Liam Brooks", deviceId: "pixel", problemId: "port", status: "Waiting for Parts", tech: "Sam", due: "Tomorrow" },
      { number: 1050, customer: "Elena Rossi", deviceId: "galaxy", problemId: "battery", status: "Ready for Pickup", tech: "Kai", due: "Ready now" },
      { number: 1051, customer: "Maya Patel", deviceId: "ipadair", problemId: "camera", status: "In Progress", tech: "Sam", due: "Today · 4 PM" },
    ],
    saleItems: [
      { id: "charger", name: "USB-C charger", priceCents: C(29) },
      { id: "case", name: "Clear case", priceCents: C(24) },
      { id: "glass", name: "Screen protector", priceCents: C(19) },
      { id: "cable", name: "Braided cable", priceCents: C(15) },
    ],
    takingsBaseCents: C(1240),
  }),
  computer_laptop: buildPreset("computer_laptop", {
    tileLine: "Diagnostics, upgrades, data",
    techName: "Sam",
    customer: {
      name: "Priya Shah",
      first: "Priya",
      phone: "(512) 555-0177",
      note: "Returning customer · 1 past repair",
    },
    devices: [
      { id: "xps", label: "Dell XPS 13", icon: "laptop" },
      { id: "macbook", label: "MacBook Air", icon: "laptop" },
      { id: "thinkpad", label: "ThinkPad T14", icon: "laptop" },
      { id: "gamingpc", label: "Gaming PC", icon: "desktop" },
    ],
    problems: [
      { id: "slow", label: "Slow, won't boot", priceCents: C(179), partId: "ssd" },
      { id: "battery", label: "Battery won't hold", priceCents: C(149), partId: "battery" },
      { id: "fan", label: "Loud fan, overheating", priceCents: C(99), partId: "fan" },
      { id: "keys", label: "Keys not working", priceCents: C(199), partId: "keyboard" },
    ],
    storyPick: { deviceId: "xps", problemId: "slow" },
    parts: [
      { id: "ssd", name: "1TB NVMe SSD", qty: 6, lowAt: 2, onOrder: 0 },
      { id: "battery", name: "Laptop battery", qty: 9, lowAt: 3, onOrder: 0 },
      { id: "fan", name: "Cooling fan", qty: 0, lowAt: 2, onOrder: 0 },
      { id: "keyboard", name: "Backlit keyboard", qty: 3, lowAt: 2, onOrder: 0 },
    ],
    waitingPartId: "fan",
    seeds: [
      { number: 1049, customer: "Noah Kim", deviceId: "gamingpc", problemId: "fan", status: "Waiting for Parts", tech: "Sam", due: "Thursday" },
      { number: 1050, customer: "Grace Liu", deviceId: "macbook", problemId: "battery", status: "Ready for Pickup", tech: "Kai", due: "Ready now" },
      { number: 1051, customer: "Ben Ortiz", deviceId: "thinkpad", problemId: "keys", status: "In Progress", tech: "Sam", due: "Today · 5 PM" },
    ],
    saleItems: [],
    takingsBaseCents: C(1860),
  }),
  console_microsoldering: buildPreset("console_microsoldering", {
    tileLine: "Boards, ports, controllers",
    techName: "Sam",
    customer: {
      name: "Marcus Lee",
      first: "Marcus",
      phone: "(512) 555-0121",
      note: "Returning customer · 3 past repairs",
    },
    devices: [
      { id: "ps5", label: "PlayStation 5", icon: "console" },
      { id: "xbox", label: "Xbox Series X", icon: "console" },
      { id: "switch", label: "Switch OLED", icon: "handheld" },
      { id: "deck", label: "Steam Deck", icon: "handheld" },
    ],
    problems: [
      { id: "hdmi", label: "No picture (HDMI)", priceCents: C(149), partId: "hdmi" },
      { id: "heat", label: "Overheating", priceCents: C(99), partId: "thermal" },
      { id: "drift", label: "Stick drift", priceCents: C(59), partId: "stick" },
      { id: "power", label: "Won't turn on", priceCents: C(199), partId: "powerIc" },
    ],
    storyPick: { deviceId: "ps5", problemId: "hdmi" },
    parts: [
      { id: "hdmi", name: "HDMI port", qty: 6, lowAt: 2, onOrder: 0 },
      { id: "thermal", name: "Thermal pad kit", qty: 12, lowAt: 4, onOrder: 0 },
      { id: "stick", name: "Analog stick", qty: 0, lowAt: 4, onOrder: 0 },
      { id: "powerIc", name: "Power IC", qty: 4, lowAt: 2, onOrder: 0 },
    ],
    waitingPartId: "stick",
    seeds: [
      { number: 1049, customer: "Ava Chen", deviceId: "switch", problemId: "drift", status: "Waiting for Parts", tech: "Sam", due: "Friday" },
      { number: 1050, customer: "Diego Ruiz", deviceId: "xbox", problemId: "heat", status: "Ready for Pickup", tech: "Kai", due: "Ready now" },
      { number: 1051, customer: "Hana Sato", deviceId: "deck", problemId: "power", status: "In Progress", tech: "Sam", due: "Today · 6 PM" },
    ],
    saleItems: [],
    takingsBaseCents: C(980),
  }),
  tv_electronics: buildPreset("tv_electronics", {
    tileLine: "Panels, power boards, audio",
    techName: "Sam",
    customer: {
      name: "Dana Brooks",
      first: "Dana",
      phone: "(512) 555-0133",
      note: "Returning customer · 1 past repair",
    },
    devices: [
      { id: "samsung", label: "Samsung 55\" QLED", icon: "tv" },
      { id: "lg", label: "LG 65\" OLED", icon: "tv" },
      { id: "sony", label: "Sony 75\" Bravia", icon: "tv" },
      { id: "soundbar", label: "Soundbar", icon: "speaker" },
    ],
    problems: [
      { id: "backlight", label: "Dark picture", priceCents: C(229), partId: "backlight" },
      { id: "power", label: "Won't power on", priceCents: C(179), partId: "psu" },
      { id: "lines", label: "Lines on screen", priceCents: C(159), partId: "tcon" },
      { id: "hdmi", label: "HDMI not working", priceCents: C(119), partId: "hdmiBoard" },
    ],
    storyPick: { deviceId: "samsung", problemId: "backlight" },
    parts: [
      { id: "backlight", name: "LED backlight kit", qty: 6, lowAt: 2, onOrder: 0 },
      { id: "psu", name: "Power board", qty: 3, lowAt: 2, onOrder: 0 },
      { id: "tcon", name: "T-con board", qty: 0, lowAt: 1, onOrder: 0 },
      { id: "hdmiBoard", name: "HDMI board", qty: 5, lowAt: 2, onOrder: 0 },
    ],
    waitingPartId: "tcon",
    seeds: [
      { number: 1049, customer: "Omar Haddad", deviceId: "sony", problemId: "lines", status: "Waiting for Parts", tech: "Sam", due: "Next week" },
      { number: 1050, customer: "Ruth Evans", deviceId: "lg", problemId: "power", status: "Ready for Pickup", tech: "Kai", due: "Ready now" },
      { number: 1051, customer: "Chris Park", deviceId: "soundbar", problemId: "hdmi", status: "In Progress", tech: "Sam", due: "Today · 5 PM" },
    ],
    saleItems: [],
    takingsBaseCents: C(2140),
  }),
};

export function getStoryPreset(shopType: ShopTypeId): StoryPreset {
  return STORY_PRESETS[shopType] ?? STORY_PRESETS.phone_tablet;
}

/* ------------------------------------------------------------------ */
/* Formatting + derived values                                         */
/* ------------------------------------------------------------------ */

export function formatMoney(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars)
    ? `$${dollars.toLocaleString("en-US")}`
    : `$${dollars.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "Charging port" → "charging port", but keeps "OLED screen", "T-con board", "1TB NVMe SSD". */
export function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text;
}

export function formatClock(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${suffix}`;
}

export function stageOf(repair: DemoRepair): StageId {
  if (repair.status === "Resolved") return "collected";
  if (repair.status === "Ready for Pickup") return "ready";
  if (repair.status === "In Progress" || repair.status === "Waiting for Parts") return "repairing";
  if (repair.quote === "approved") return "approved";
  return "checked_in";
}

export function stageIndex(stage: StageId): number {
  return STAGES.findIndex((s) => s.id === stage);
}

export function stageLabel(stage: StageId): string {
  return STAGES.find((s) => s.id === stage)?.label ?? stage;
}

export function getRepair(state: DemoState, id: string | null | undefined): DemoRepair | null {
  if (!id) return null;
  return state.repairs.find((r) => r.id === id) ?? null;
}

export function getStoryRepair(state: DemoState): DemoRepair | null {
  return getRepair(state, state.storyRepairId);
}

export function getSelectedRepair(state: DemoState): DemoRepair | null {
  return getRepair(state, state.selectedRepairId);
}

export function getPart(state: DemoState, id: string | null | undefined): DemoPart | null {
  if (!id) return null;
  return state.parts.find((p) => p.id === id) ?? null;
}

export function isLow(part: DemoPart): boolean {
  return part.qty <= part.lowAt;
}

export function cartTotalCents(state: DemoState): number {
  if (!state.shopType) return 0;
  const items = getStoryPreset(state.shopType).saleItems;
  return state.cart.reduce((sum, line) => {
    const item = items.find((i) => i.id === line.itemId);
    return sum + (item ? item.priceCents * line.qty : 0);
  }, 0);
}

export interface TodayFigures {
  takingsCents: number;
  owedCents: number;
  ready: number;
}

export function todayFigures(state: DemoState): TodayFigures {
  if (!state.shopType) return { takingsCents: 0, owedCents: 0, ready: 0 };
  const base = getStoryPreset(state.shopType).takingsBaseCents;
  let takings = base;
  let owed = 0;
  let ready = 0;
  for (const r of state.repairs) {
    if (r.paid && r.method) takings += r.priceCents;
    if (r.status === "Ready for Pickup") {
      ready += 1;
      if (!r.paid) owed += r.priceCents;
    }
  }
  for (const sale of state.sales) takings += sale.totalCents;
  return { takingsCents: takings, owedCents: owed, ready };
}

export interface NeedsYouItem {
  id: "ready" | "approval" | "waiting" | "low";
  label: string;
  count: number;
  target: { view: NavView; filter?: RepairsFilter };
}

/** Mirrors the real "Needs you" list: non-zero counts only. */
export function needsYou(state: DemoState): NeedsYouItem[] {
  const ready = state.repairs.filter((r) => r.status === "Ready for Pickup").length;
  const approval = state.repairs.filter((r) => r.quote === "sent").length;
  const waiting = state.repairs.filter((r) => r.status === "Waiting for Parts").length;
  const low = state.parts.filter(isLow).length;
  const items: NeedsYouItem[] = [
    { id: "ready", label: "Ready for pickup", count: ready, target: { view: "repairs", filter: "ready" } },
    { id: "approval", label: "Waiting on a customer's OK", count: approval, target: { view: "repairs", filter: "open" } },
    { id: "waiting", label: "Waiting for parts", count: waiting, target: { view: "repairs", filter: "waiting" } },
    { id: "low", label: "Low stock", count: low, target: { view: "stock" } },
  ];
  return items.filter((i) => i.count > 0);
}

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

const START_CLOCK = 10 * 60 + 38; // 10:38 AM

function emptyPhone(): PhoneState {
  return { open: false, screen: "messages", messages: [], banner: null, quoteRepairId: null };
}

export function createDemoState(shopType: ShopTypeId | null = null): DemoState {
  const base: DemoState = {
    shopType: null,
    view: "welcome",
    role: "owner",
    repairs: [],
    parts: [],
    selectedRepairId: null,
    storyRepairId: null,
    intake: { open: false, deviceId: null, problemId: null },
    paymentOpen: false,
    phone: emptyPhone(),
    cart: [],
    saleCheckout: false,
    sales: [],
    resumeOffer: null,
    repairsFilter: "all",
    techSeen: false,
    saleBaseline: 0,
    nextNumber: 1052,
    clock: START_CLOCK,
    seq: 0,
    lastEvent: null,
  };
  return shopType ? demoReducer(base, { type: "pickShop", shopType }) : base;
}

function seedRepairs(preset: StoryPreset): DemoRepair[] {
  return preset.seeds.map((seed) => {
    const device = preset.devices.find((d) => d.id === seed.deviceId) ?? preset.devices[0]!;
    const problem = preset.problems.find((p) => p.id === seed.problemId) ?? preset.problems[0]!;
    const first = seed.customer.split(" ")[0] ?? seed.customer;
    const started = seed.status !== "New";
    return {
      id: `seed-${seed.number}`,
      number: seed.number,
      customer: seed.customer,
      customerFirst: first,
      device: device.label,
      deviceIcon: device.icon,
      problem: problem.label,
      priceCents: problem.priceCents,
      status: seed.status,
      quote: "approved",
      paid: false,
      method: null,
      partId: problem.partId,
      // The waiting repair hasn't had its part yet; the others already used theirs.
      partUsed: started && seed.status !== "Waiting for Parts",
      tech: seed.tech,
      due: seed.due,
      activity: [
        { id: `seed-${seed.number}-a`, text: "Checked in", time: "9:12 AM" },
        { id: `seed-${seed.number}-b`, text: `Quote approved by ${first}`, time: "9:20 AM" },
      ],
    };
  });
}

/* ------------------------------------------------------------------ */
/* Actions + reducer                                                   */
/* ------------------------------------------------------------------ */

export type DemoAction =
  | { type: "pickShop"; shopType: ShopTypeId }
  | { type: "navigate"; view: NavView }
  | { type: "openRepair"; repairId: string }
  | { type: "openIntake" }
  | { type: "closeIntake" }
  | { type: "pickDevice"; deviceId: string }
  | { type: "pickProblem"; problemId: string }
  | { type: "checkIn" }
  | { type: "sendQuote"; repairId: string }
  | { type: "phoneOpenQuote" }
  | { type: "phoneApprove" }
  | { type: "phoneBack" }
  | { type: "phoneConfirm" }
  | { type: "phoneShow" }
  | { type: "phoneClose" }
  | { type: "dismissBanner" }
  | { type: "startRepair"; repairId: string }
  | { type: "markReady"; repairId: string }
  | { type: "resumeRepair"; repairId: string }
  | { type: "openPayment"; repairId: string }
  | { type: "closePayment" }
  | { type: "pay"; repairId: string; method: PaymentMethod }
  | { type: "handOver"; repairId: string }
  | { type: "orderPart"; partId: string; qty: number }
  | { type: "receivePart"; partId: string }
  | { type: "dismissResume" }
  | { type: "setRole"; role: DemoRole }
  | { type: "addToCart"; itemId: string }
  | { type: "removeFromCart"; itemId: string }
  | { type: "openSaleCheckout" }
  | { type: "closeSaleCheckout" }
  | { type: "chargeSale"; method: PaymentMethod }
  | { type: "setRepairsFilter"; filter: RepairsFilter }
  | { type: "beginExtra"; id: ExtraId };

function bump(state: DemoState, kind: DemoEventKind, minutes = 1): DemoState {
  const seq = state.seq + 1;
  return { ...state, seq, clock: state.clock + minutes, lastEvent: { kind, seq } };
}

function updateRepair(
  state: DemoState,
  repairId: string,
  fn: (r: DemoRepair) => DemoRepair,
): DemoState {
  return { ...state, repairs: state.repairs.map((r) => (r.id === repairId ? fn(r) : r)) };
}

function addActivity(repair: DemoRepair, text: string, state: DemoState): DemoRepair {
  return {
    ...repair,
    activity: [
      ...repair.activity,
      { id: `${repair.id}-act-${state.seq}-${repair.activity.length}`, text, time: formatClock(state.clock) },
    ],
  };
}

function pushPhoneMessage(
  state: DemoState,
  msg: Omit<PhoneMessage, "id" | "time">,
  options: { open?: boolean; banner?: boolean },
): DemoState {
  const full: PhoneMessage = { ...msg, id: `msg-${state.seq}-${state.phone.messages.length}`, time: formatClock(state.clock) };
  return {
    ...state,
    phone: {
      ...state.phone,
      messages: [...state.phone.messages, full],
      open: options.open ? true : state.phone.open,
      screen: options.open ? "messages" : state.phone.screen,
      banner: options.banner ? full : state.phone.banner,
    },
  };
}

function takePart(state: DemoState, partId: string | null): DemoState {
  if (!partId) return state;
  return {
    ...state,
    parts: state.parts.map((p) => (p.id === partId ? { ...p, qty: Math.max(0, p.qty - 1) } : p)),
  };
}

const MONEY_VIEWS: readonly DemoView[] = ["sales"];

export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  switch (action.type) {
    case "pickShop": {
      const preset = getStoryPreset(action.shopType);
      const fresh = createDemoState(null);
      return bump(
        {
          ...fresh,
          shopType: action.shopType,
          view: "counter",
          repairs: seedRepairs(preset),
          parts: preset.parts.map((p) => ({ ...p })),
        },
        "shop",
        0,
      );
    }

    case "navigate": {
      if (!state.shopType) return state;
      if (action.view === "sales" && (state.role === "tech" || !getStoryPreset(state.shopType).labels.sales)) {
        return state;
      }
      return {
        ...state,
        view: action.view,
        intake: { open: false, deviceId: null, problemId: null },
        paymentOpen: false,
        saleCheckout: false,
        repairsFilter: action.view === "repairs" ? state.repairsFilter : "all",
      };
    }

    case "setRepairsFilter":
      if (!state.shopType) return state;
      return { ...state, view: "repairs", repairsFilter: action.filter };

    case "openRepair": {
      if (!getRepair(state, action.repairId)) return state;
      return {
        ...state,
        view: "repair",
        selectedRepairId: action.repairId,
        intake: { open: false, deviceId: null, problemId: null },
        paymentOpen: false,
        saleCheckout: false,
      };
    }

    case "openIntake":
      if (!state.shopType) return state;
      return bump(
        {
          ...state,
          intake: { open: true, deviceId: null, problemId: null },
          paymentOpen: false,
          saleCheckout: false,
        },
        "intake",
        0,
      );

    case "closeIntake":
      return { ...state, intake: { open: false, deviceId: null, problemId: null } };

    case "pickDevice": {
      if (!state.shopType || !state.intake.open) return state;
      const ok = getStoryPreset(state.shopType).devices.some((d) => d.id === action.deviceId);
      return ok ? { ...state, intake: { ...state.intake, deviceId: action.deviceId } } : state;
    }

    case "pickProblem": {
      if (!state.shopType || !state.intake.open) return state;
      const ok = getStoryPreset(state.shopType).problems.some((p) => p.id === action.problemId);
      return ok ? { ...state, intake: { ...state.intake, problemId: action.problemId } } : state;
    }

    case "checkIn": {
      if (!state.shopType || !state.intake.open) return state;
      const preset = getStoryPreset(state.shopType);
      const device = preset.devices.find((d) => d.id === state.intake.deviceId);
      const problem = preset.problems.find((p) => p.id === state.intake.problemId);
      if (!device || !problem) return state;
      const next = bump(state, "checkedIn", 2);
      const number = state.nextNumber;
      const id = `repair-${number}`;
      const repair: DemoRepair = {
        id,
        number,
        customer: preset.customer.name,
        customerFirst: preset.customer.first,
        device: device.label,
        deviceIcon: device.icon,
        problem: problem.label,
        priceCents: problem.priceCents,
        status: "New",
        quote: "draft",
        paid: false,
        method: null,
        partId: problem.partId,
        partUsed: false,
        tech: null,
        due: "Today · 5 PM",
        activity: [{ id: `${id}-act-0`, text: `Checked in by ${preset.ownerName}`, time: formatClock(next.clock) }],
      };
      return {
        ...next,
        repairs: [repair, ...state.repairs],
        nextNumber: number + 1,
        storyRepairId: state.storyRepairId ?? id,
        selectedRepairId: id,
        view: "repair",
        intake: { open: false, deviceId: null, problemId: null },
      };
    }

    case "sendQuote": {
      const repair = getRepair(state, action.repairId);
      if (!repair || repair.quote !== "draft" || repair.status !== "New" || state.role === "tech" || !state.shopType) {
        return state;
      }
      const next = bump(state, "quoteSent", 1);
      const withQuote = updateRepair(next, repair.id, (r) =>
        addActivity({ ...r, quote: "sent" }, `Quote texted to ${r.customerFirst}`, next),
      );
      const sent = pushPhoneMessage(
        withQuote,
        {
          kind: "estimate",
          repairId: repair.id,
          text: `Estimate #${repair.number}: ${formatMoney(repair.priceCents)}. Approve or decline online:`,
          link: `rh.link/e/${repair.number}`,
        },
        { open: true },
      );
      return { ...sent, phone: { ...sent.phone, quoteRepairId: repair.id, banner: null } };
    }

    case "phoneOpenQuote": {
      const repair = getRepair(state, state.phone.quoteRepairId);
      if (!repair || state.phone.screen !== "messages") return state;
      return {
        ...state,
        phone: { ...state.phone, open: true, banner: null, screen: repair.quote === "approved" ? "approved" : "quote" },
      };
    }

    case "phoneApprove":
      if (state.phone.screen !== "quote") return state;
      return { ...state, phone: { ...state.phone, screen: "confirm" } };

    case "phoneBack":
      if (state.phone.screen === "confirm") return { ...state, phone: { ...state.phone, screen: "quote" } };
      if (state.phone.screen === "quote" || state.phone.screen === "approved") {
        return { ...state, phone: { ...state.phone, screen: "messages" } };
      }
      return state;

    case "phoneConfirm": {
      const repair = getRepair(state, state.phone.quoteRepairId);
      if (!repair || state.phone.screen !== "confirm" || repair.quote !== "sent") return state;
      const next = bump(state, "approved", 3);
      const approved = updateRepair(next, repair.id, (r) =>
        addActivity({ ...r, quote: "approved" }, `Quote approved by ${r.customerFirst}`, next),
      );
      return { ...approved, phone: { ...approved.phone, screen: "approved" } };
    }

    case "phoneShow":
      if (state.phone.messages.length === 0) return state;
      return { ...state, phone: { ...state.phone, open: true, screen: "messages", banner: null } };

    case "phoneClose":
      return { ...state, phone: { ...state.phone, open: false, screen: "messages", banner: null } };

    case "dismissBanner":
      return { ...state, phone: { ...state.phone, banner: null } };

    case "startRepair": {
      const repair = getRepair(state, action.repairId);
      if (!repair || repair.status !== "New" || !state.shopType) return state;
      const preset = getStoryPreset(state.shopType);
      const next = bump(state, "started", 4);
      const part = getPart(next, repair.partId);
      let out = updateRepair(next, repair.id, (r) => {
        let updated = addActivity(
          { ...r, status: "In Progress", tech: r.tech ?? preset.techName, partUsed: true },
          `Repair started by ${r.tech ?? preset.techName}`,
          next,
        );
        if (part && !r.partUsed) {
          updated = addActivity(updated, `1 × ${part.name} taken from stock`, next);
        }
        return updated;
      });
      if (part && !repair.partUsed) out = takePart(out, part.id);
      return { ...out, phone: { ...out.phone, open: false, banner: null } };
    }

    case "markReady": {
      const repair = getRepair(state, action.repairId);
      if (!repair || repair.status !== "In Progress" || !state.shopType) return state;
      const preset = getStoryPreset(state.shopType);
      const next = bump(state, "ready", 40);
      const out = updateRepair(next, repair.id, (r) =>
        addActivity({ ...r, status: "Ready for Pickup", due: "Ready now" }, `Marked ready · ${r.customerFirst} texted`, next),
      );
      return pushPhoneMessage(
        { ...out, phone: { ...out.phone, open: false } },
        {
          kind: "ready",
          repairId: repair.id,
          text: `Hi ${repair.customerFirst}, your device is repaired and ready to collect from ${preset.shopName}. Please bring ticket #${repair.number} with you. See you soon!`,
        },
        { banner: true },
      );
    }

    case "resumeRepair": {
      const repair = getRepair(state, action.repairId);
      if (!repair || repair.status !== "Waiting for Parts") return state;
      const part = getPart(state, repair.partId);
      if (part && !repair.partUsed && part.qty < 1) return state;
      const next = bump(state, "resumed", 2);
      let out = updateRepair(next, repair.id, (r) => {
        let updated = addActivity({ ...r, status: "In Progress", partUsed: true }, "Part arrived · repair resumed", next);
        if (part && !r.partUsed) updated = addActivity(updated, `1 × ${part.name} taken from stock`, next);
        return updated;
      });
      if (part && !repair.partUsed) out = takePart(out, part.id);
      return { ...out, resumeOffer: state.resumeOffer === repair.id ? null : state.resumeOffer };
    }

    case "openPayment": {
      const repair = getRepair(state, action.repairId);
      if (!repair || repair.status !== "Ready for Pickup" || repair.paid || state.role === "tech") return state;
      return {
        ...state,
        view: "repair",
        selectedRepairId: repair.id,
        paymentOpen: true,
        phone: { ...state.phone, banner: null },
      };
    }

    case "closePayment":
      return { ...state, paymentOpen: false };

    case "pay": {
      const repair = getRepair(state, action.repairId);
      if (!repair || repair.paid || repair.status !== "Ready for Pickup" || state.role === "tech") return state;
      const next = bump(state, "paid", 1);
      const methodLabel = action.method === "card" ? "card" : action.method === "cash" ? "cash" : "other";
      const out = updateRepair(next, repair.id, (r) =>
        addActivity({ ...r, paid: true, method: action.method }, `Paid ${formatMoney(r.priceCents)} by ${methodLabel}`, next),
      );
      return pushPhoneMessage(
        out,
        {
          kind: "receipt",
          repairId: repair.id,
          text: `Payment of ${formatMoney(repair.priceCents)} received for invoice #${repair.number}. Thank you!`,
        },
        { banner: true },
      );
    }

    case "handOver": {
      const repair = getRepair(state, action.repairId);
      if (!repair || repair.status !== "Ready for Pickup" || !state.shopType) return state;
      const preset = getStoryPreset(state.shopType);
      const next = bump(state, "collected", 2);
      const out = updateRepair(next, repair.id, (r) =>
        addActivity({ ...r, status: "Resolved", due: "Collected" }, `Collected by ${r.customerFirst}`, next),
      );
      return pushPhoneMessage(
        { ...out, paymentOpen: false },
        {
          kind: "review",
          repairId: repair.id,
          text: `Hi ${repair.customerFirst}, thanks for choosing ${preset.shopName}! If we did right by you, a quick review would mean a lot:`,
          link: "rh.link/review",
        },
        { banner: true },
      );
    }

    case "orderPart": {
      const part = getPart(state, action.partId);
      if (!part || part.onOrder > 0 || action.qty < 1) return state;
      const next = bump(state, "ordered", 1);
      return {
        ...next,
        parts: next.parts.map((p) => (p.id === part.id ? { ...p, onOrder: action.qty } : p)),
      };
    }

    case "receivePart": {
      const part = getPart(state, action.partId);
      if (!part || part.onOrder < 1) return state;
      const next = bump(state, "received", 1);
      const waiting = state.repairs.find(
        (r) => r.status === "Waiting for Parts" && r.partId === part.id && !r.partUsed,
      );
      return {
        ...next,
        parts: next.parts.map((p) => (p.id === part.id ? { ...p, qty: p.qty + p.onOrder, onOrder: 0 } : p)),
        resumeOffer: waiting ? waiting.id : state.resumeOffer,
      };
    }

    case "dismissResume":
      return { ...state, resumeOffer: null };

    case "setRole": {
      if (!state.shopType || state.role === action.role) return state;
      const next = bump(state, "role", 0);
      return {
        ...next,
        role: action.role,
        techSeen: state.techSeen || action.role === "tech",
        view: action.role === "tech" && MONEY_VIEWS.includes(state.view) ? "counter" : state.view,
        paymentOpen: false,
        saleCheckout: false,
      };
    }

    case "addToCart": {
      if (!state.shopType || state.role === "tech") return state;
      const item = getStoryPreset(state.shopType).saleItems.find((i) => i.id === action.itemId);
      if (!item) return state;
      const existing = state.cart.find((l) => l.itemId === item.id);
      const cart = existing
        ? state.cart.map((l) => (l.itemId === item.id ? { ...l, qty: l.qty + 1 } : l))
        : [...state.cart, { itemId: item.id, qty: 1 }];
      return bump({ ...state, cart }, "cart", 0);
    }

    case "removeFromCart": {
      const cart = state.cart
        .map((l) => (l.itemId === action.itemId ? { ...l, qty: l.qty - 1 } : l))
        .filter((l) => l.qty > 0);
      return { ...state, cart, saleCheckout: cart.length > 0 ? state.saleCheckout : false };
    }

    case "openSaleCheckout":
      if (state.cart.length === 0 || state.role === "tech") return state;
      return { ...state, saleCheckout: true };

    case "closeSaleCheckout":
      return { ...state, saleCheckout: false };

    case "beginExtra": {
      if (action.id === "quick-sale") return { ...state, saleBaseline: state.sales.length };
      if (action.id === "tech-view") return { ...state, techSeen: false };
      if (!state.shopType) return state;
      // "Order a part" can be replayed: put the waiting repair and its part back.
      const preset = getStoryPreset(state.shopType);
      const seed = preset.seeds.find((x) => x.status === "Waiting for Parts");
      if (!seed) return state;
      const repairId = `seed-${seed.number}`;
      return {
        ...state,
        resumeOffer: null,
        parts: state.parts.map((p) => (p.id === preset.waitingPartId ? { ...p, qty: 0, onOrder: 0 } : p)),
        repairs: state.repairs.map((r) =>
          r.id === repairId
            ? { ...r, status: "Waiting for Parts", partUsed: false, paid: false, method: null, due: seed.due }
            : r,
        ),
      };
    }

    case "chargeSale": {
      if (state.cart.length === 0 || !state.saleCheckout || state.role === "tech") return state;
      const total = cartTotalCents(state);
      const items = state.cart.reduce((n, l) => n + l.qty, 0);
      const next = bump(state, "sale", 1);
      return {
        ...next,
        cart: [],
        saleCheckout: false,
        sales: [{ id: `sale-${next.seq}`, totalCents: total, items, method: action.method }, ...state.sales],
      };
    }
  }
}

/* ------------------------------------------------------------------ */
/* Story: steps, beats, extras                                         */
/* ------------------------------------------------------------------ */

export type CoachDevice = "ipad" | "phone";

export interface StoryBeat {
  /** Matches a `data-coach` attribute on the element to tap. */
  coach: string;
  device: CoachDevice;
  /** The exact words on the button. */
  label: string;
  /** Instruction; `{label}` is replaced by the bold button label. */
  hint: string;
  action: (state: DemoState) => DemoAction | null;
  done: (state: DemoState) => boolean;
}

export interface StoryStep {
  id: string;
  /** Core steps map 1:1 to a stage; extras have none. */
  stage: StageId | null;
  title: string;
  /** One-line scene setter shown above "Do this". */
  scene: string;
  beats: readonly StoryBeat[];
  /** Past-tense line added to the "What happened" list. */
  happened: string;
  /** How the real product does it — specific, verified capabilities. */
  realApp: string;
  /** Actions run once the step is finished, after a short pause (e.g. tuck the phone away). */
  settle?: (state: DemoState) => DemoAction[];
  /** Actions run when an extra starts, to put the right screen in front. */
  setup?: (state: DemoState) => DemoAction[];
}

export function stepDone(step: StoryStep, state: DemoState): boolean {
  const last = step.beats[step.beats.length - 1];
  return last ? last.done(state) : true;
}

export function currentBeatIndex(step: StoryStep, state: DemoState): number {
  const idx = step.beats.findIndex((b) => !b.done(state));
  return idx === -1 ? step.beats.length : idx;
}

export function currentBeat(step: StoryStep, state: DemoState): StoryBeat | null {
  return step.beats[currentBeatIndex(step, state)] ?? null;
}

/** Splits a hint into text and the bold label so the guide can render it. */
export function hintParts(beat: StoryBeat): { before: string; label: string; after: string } {
  const [before = "", after = ""] = beat.hint.split("{label}");
  return { before, label: beat.label, after };
}

export function hintText(beat: StoryBeat): string {
  return beat.hint.replace("{label}", beat.label);
}

function storyRepairIs(state: DemoState, pred: (r: DemoRepair) => boolean): boolean {
  const r = getStoryRepair(state);
  return r ? pred(r) : false;
}

const AFTER_START: readonly RepairStatus[] = ["In Progress", "Ready for Pickup", "Resolved"];

export function getCoreSteps(shopType: ShopTypeId): readonly StoryStep[] {
  const preset = getStoryPreset(shopType);
  const device = preset.devices.find((d) => d.id === preset.storyPick.deviceId)!;
  const problem = preset.problems.find((p) => p.id === preset.storyPick.problemId)!;
  const part = preset.parts.find((p) => p.id === problem.partId)!;
  const first = preset.customer.first;
  const price = formatMoney(problem.priceCents);
  const hasRepair = (s: DemoState) => s.storyRepairId !== null;
  const rid = (s: DemoState) => s.storyRepairId ?? "";

  return [
    {
      id: "check-in",
      stage: "checked_in",
      title: "Check in a repair",
      scene: `${first} walks in with a ${device.label}: "${lowerFirst(problem.label)}".`,
      beats: [
        {
          coach: "counter-primary",
          device: "ipad",
          label: preset.labels.primary,
          hint: "Tap {label} on the Counter.",
          action: () => ({ type: "openIntake" }),
          done: (s) => hasRepair(s) || s.intake.open,
        },
        {
          coach: `intake-device-${device.id}`,
          device: "ipad",
          label: device.label,
          hint: `${first} is already picked. Now pick the device: {label}.`,
          action: () => ({ type: "pickDevice", deviceId: device.id }),
          done: (s) => hasRepair(s) || (s.intake.open && s.intake.deviceId === device.id),
        },
        {
          coach: `intake-problem-${problem.id}`,
          device: "ipad",
          label: problem.label,
          hint: "Pick the problem: {label}. The price fills in from your price list.",
          action: () => ({ type: "pickProblem", problemId: problem.id }),
          done: (s) =>
            hasRepair(s) ||
            (s.intake.open && s.intake.deviceId === device.id && s.intake.problemId === problem.id),
        },
        {
          coach: "intake-check-in",
          device: "ipad",
          label: "Check in repair",
          hint: "Tap {label}.",
          action: () => ({ type: "checkIn" }),
          done: hasRepair,
        },
      ],
      happened: `Repair #1052 created for ${first}: ${device.label}, ${lowerFirst(problem.label)}, ${price}.`,
      realApp:
        "Check-in is one screen: customer, device, problem. Serial or IMEI, unlock code, pickup time and notes are optional. Right after, you can print a claim stub or text the customer a receipt.",
    },
    {
      id: "approval",
      stage: "approved",
      title: "Get the quote approved",
      scene: `Before any work starts, ${first} OKs the price.`,
      beats: [
        {
          coach: "repair-primary",
          device: "ipad",
          label: `Text quote to ${first}`,
          hint: "Tap {label}.",
          action: (s) => ({ type: "sendQuote", repairId: rid(s) }),
          done: (s) => storyRepairIs(s, (r) => r.quote !== "draft"),
        },
        {
          coach: "phone-open-quote",
          device: "phone",
          label: "View quote",
          hint: `You're ${first} now. Tap {label} in the text.`,
          action: () => ({ type: "phoneOpenQuote" }),
          done: (s) =>
            storyRepairIs(s, (r) => r.quote === "approved") ||
            (s.phone.open && s.phone.screen !== "messages"),
        },
        {
          coach: "phone-approve",
          device: "phone",
          label: `Approve ${price}`,
          hint: "Tap {label}.",
          action: () => ({ type: "phoneApprove" }),
          done: (s) =>
            storyRepairIs(s, (r) => r.quote === "approved") ||
            (s.phone.open && s.phone.screen === "confirm"),
        },
        {
          coach: "phone-confirm",
          device: "phone",
          label: "Yes, go ahead",
          hint: "Confirm with {label}.",
          action: () => ({ type: "phoneConfirm" }),
          done: (s) => storyRepairIs(s, (r) => r.quote === "approved"),
        },
      ],
      happened: `${first} approved the ${price} quote from a text message.`,
      realApp:
        "Quotes go out by text or email. The customer approves or declines on their phone, can add a signature, and the decision is saved on the repair.",
      settle: () => [{ type: "phoneClose" }],
    },
    {
      id: "repair",
      stage: "repairing",
      title: "Start the repair",
      scene: `${preset.techName}, your technician, picks it up.`,
      beats: [
        {
          coach: "repair-primary",
          device: "ipad",
          label: "Start repair",
          hint: "Tap {label}.",
          action: (s) => ({ type: "startRepair", repairId: rid(s) }),
          done: (s) => storyRepairIs(s, (r) => AFTER_START.includes(r.status)),
        },
      ],
      happened: `${preset.techName} started the repair. 1 ${part.name} came off stock (${part.qty} → ${part.qty - 1}).`,
      realApp:
        "Adding a part from your catalogue takes it off stock automatically, and removing it puts it back. Technicians see the job, never the prices.",
    },
    {
      id: "ready",
      stage: "ready",
      title: "Mark it ready",
      scene: "40 minutes later, the fix is done.",
      beats: [
        {
          coach: "repair-primary",
          device: "ipad",
          label: "Mark ready for pickup",
          hint: "Tap {label}.",
          action: (s) => ({ type: "markReady", repairId: rid(s) }),
          done: (s) => storyRepairIs(s, (r) => r.status === "Ready for Pickup" || r.status === "Resolved"),
        },
      ],
      happened: `Marked ready. ${first} got a text to come and collect it.`,
      realApp:
        "One tap sets Ready and sends the pickup text. The wording is yours to edit, and it falls back to email if a text can't be delivered.",
    },
    {
      id: "collect",
      stage: "collected",
      title: "Get paid and hand it back",
      scene: `${first} is back at the counter.`,
      beats: [
        {
          coach: "repair-primary",
          device: "ipad",
          label: `Take payment ${price}`,
          hint: "Tap {label}.",
          action: (s) => ({ type: "openPayment", repairId: rid(s) }),
          done: (s) => storyRepairIs(s, (r) => r.paid || r.status === "Resolved") || s.paymentOpen,
        },
        {
          coach: "pay-card",
          device: "ipad",
          label: "Card",
          hint: "Choose {label}.",
          action: (s) => ({ type: "pay", repairId: rid(s), method: "card" }),
          done: (s) => storyRepairIs(s, (r) => r.paid || r.status === "Resolved"),
        },
        {
          coach: "pay-hand-over",
          device: "ipad",
          label: "Hand over to customer",
          hint: "Tap {label}.",
          action: (s) => ({ type: "handOver", repairId: rid(s) }),
          done: (s) => storyRepairIs(s, (r) => r.status === "Resolved"),
        },
      ],
      happened: `Paid ${price} by card and handed back. ${first} got a receipt and a review request.`,
      realApp:
        "Take card, cash, check or store credit, with a Stripe or Square terminal if you use one. Deposits come off the bill automatically, and a review request follows pickup.",
    },
  ];
}

export type ExtraId = "order-part" | "tech-view" | "quick-sale";

export interface ExtraStory extends StoryStep {
  id: ExtraId;
  blurb: string;
  minutes: string;
}

/** Every extra starts from a clear screen: no sheets, no phone, owner signed in. */
const CLEAR_SCREEN: readonly DemoAction[] = [
  { type: "closeIntake" },
  { type: "closePayment" },
  { type: "closeSaleCheckout" },
  { type: "phoneClose" },
  { type: "setRole", role: "owner" },
];

export function getExtraStories(shopType: ShopTypeId): readonly ExtraStory[] {
  const preset = getStoryPreset(shopType);
  const waitingPart = preset.parts.find((p) => p.id === preset.waitingPartId)!;
  const waitingSeed = preset.seeds.find((s) => s.status === "Waiting for Parts")!;
  const waitingId = `seed-${waitingSeed.number}`;
  const orderQty = 5;
  const waitingRepair = (s: DemoState) => getRepair(s, waitingId);
  const partNow = (s: DemoState) => getPart(s, waitingPart.id);
  const received = (s: DemoState) => (partNow(s)?.qty ?? 0) > 0 || waitingRepair(s)?.status !== "Waiting for Parts";

  const extras: ExtraStory[] = [
    {
      id: "order-part",
      stage: null,
      title: "Order a part",
      blurb: `Repair #${waitingSeed.number} is stuck waiting on a ${lowerFirst(waitingPart.name)}.`,
      minutes: "30 sec",
      scene: `#${waitingSeed.number} for ${waitingSeed.customer.split(" ")[0]} can't continue until a ${lowerFirst(waitingPart.name)} arrives.`,
      setup: () => [...CLEAR_SCREEN, { type: "beginExtra", id: "order-part" }],
      beats: [
        {
          coach: "nav-stock",
          device: "ipad",
          label: preset.labels.stock,
          hint: "Open {label} in the menu.",
          action: () => ({ type: "navigate", view: "stock" }),
          done: (s) => s.view === "stock" || (partNow(s)?.onOrder ?? 0) > 0 || received(s),
        },
        {
          coach: `stock-order-${waitingPart.id}`,
          device: "ipad",
          label: `Order ${orderQty}`,
          hint: `${waitingPart.name} is at 0. Tap {label}.`,
          action: () => ({ type: "orderPart", partId: waitingPart.id, qty: orderQty }),
          done: (s) => (partNow(s)?.onOrder ?? 0) > 0 || received(s),
        },
        {
          coach: `stock-receive-${waitingPart.id}`,
          device: "ipad",
          label: "Mark received",
          hint: "The box arrives. Tap {label}.",
          action: () => ({ type: "receivePart", partId: waitingPart.id }),
          done: received,
        },
        {
          coach: "stock-resume",
          device: "ipad",
          label: `Resume #${waitingSeed.number}`,
          hint: "The waiting repair can restart. Tap {label}.",
          action: () => ({ type: "resumeRepair", repairId: waitingId }),
          done: (s) => waitingRepair(s)?.status !== "Waiting for Parts",
        },
      ],
      happened: `${orderQty} × ${waitingPart.name} received, and #${waitingSeed.number} went back on the bench.`,
      realApp:
        "Part orders go Needed → Ordered → Received. Receiving adds the stock and offers to restart any repair that was waiting on it. Low stock shows on the Counter's Needs you list.",
    },
    {
      id: "tech-view",
      stage: null,
      title: "What technicians see",
      blurb: `Sign in as ${preset.techName} and watch the prices disappear.`,
      minutes: "15 sec",
      scene: `${preset.techName} works the bench. Let's see the same repair through ${preset.techName}'s eyes.`,
      setup: (s) => {
        const target = s.storyRepairId ?? s.repairs[0]?.id;
        return [
          ...CLEAR_SCREEN,
          { type: "beginExtra", id: "tech-view" },
          ...(target ? ([{ type: "openRepair", repairId: target }] as DemoAction[]) : []),
        ];
      },
      beats: [
        {
          coach: "role-switch",
          device: "ipad",
          label: `${preset.ownerName} · Owner`,
          hint: `Tap {label} at the top to switch to ${preset.techName}.`,
          action: () => ({ type: "setRole", role: "tech" }),
          done: (s) => s.techSeen,
        },
        {
          coach: "role-switch",
          device: "ipad",
          label: `${preset.techName} · Technician`,
          hint: "No prices, no payments, no register. Tap {label} to switch back.",
          action: () => ({ type: "setRole", role: "owner" }),
          done: (s) => s.techSeen && s.role === "owner",
        },
      ],
      happened: `Saw the shop as ${preset.techName}: the job and its notes, but no prices or payments.`,
      realApp:
        "Technicians never see prices, payments, quotes or the register. Those pages don't open for them at all, so nothing leaks by accident.",
    },
  ];

  if (preset.saleItems.length >= 2 && preset.labels.sales) {
    const [a, b] = preset.saleItems as [DemoSaleItem, DemoSaleItem];
    const total = formatMoney(a.priceCents + b.priceCents);
    const salesLabel = preset.labels.sales;
    const sold = (s: DemoState) => s.sales.length > s.saleBaseline;
    extras.push({
      id: "quick-sale",
      stage: null,
      title: "Ring up a quick sale",
      blurb: "Someone just wants a charger and a case.",
      minutes: "20 sec",
      scene: "A walk-in just wants a charger and a case.",
      setup: () => [...CLEAR_SCREEN, { type: "beginExtra", id: "quick-sale" }],
      beats: [
        {
          coach: "nav-sales",
          device: "ipad",
          label: salesLabel,
          hint: "Open {label} in the menu.",
          action: () => ({ type: "navigate", view: "sales" }),
          done: (s) => s.view === "sales" || sold(s),
        },
        {
          coach: `sale-item-${a.id}`,
          device: "ipad",
          label: a.name,
          hint: "Add {label}.",
          action: () => ({ type: "addToCart", itemId: a.id }),
          done: (s) => s.cart.some((l) => l.itemId === a.id) || sold(s),
        },
        {
          coach: `sale-item-${b.id}`,
          device: "ipad",
          label: b.name,
          hint: "Add {label}.",
          action: () => ({ type: "addToCart", itemId: b.id }),
          done: (s) => s.cart.some((l) => l.itemId === b.id) || sold(s),
        },
        {
          coach: "sale-charge",
          device: "ipad",
          label: `Charge ${total}`,
          hint: "Tap {label}.",
          action: () => ({ type: "openSaleCheckout" }),
          done: (s) => s.saleCheckout || sold(s),
        },
        {
          coach: "sale-pay-card",
          device: "ipad",
          label: "Card",
          hint: "Choose {label}.",
          action: () => ({ type: "chargeSale", method: "card" }),
          done: (s) => sold(s),
        },
      ],
      happened: `Sold a ${lowerFirst(a.name)} and a ${lowerFirst(b.name)} for ${total}. It's already in today's takings.`,
      realApp:
        "The register handles accessories and walk-in sales by card or cash, with receipts by text or email, and every sale lands in today's takings.",
    });
  }

  return extras;
}

/**
 * Rebuilds the state a visitor would have after finishing `stepIndex` core
 * steps (0 = just picked the shop). Used for Back, map jumps and switching
 * shop type mid-story.
 */
export function fastForward(shopType: ShopTypeId, stepIndex: number): DemoState {
  let state = createDemoState(shopType);
  const steps = getCoreSteps(shopType);
  const upto = Math.max(0, Math.min(stepIndex, steps.length));
  for (let i = 0; i < upto; i += 1) {
    state = playStep(steps[i]!, state);
    for (const a of steps[i]!.settle?.(state) ?? []) state = demoReducer(state, a);
  }
  // A rebuilt state should not pop an old text notification.
  return demoReducer(state, { type: "dismissBanner" });
}

/** Plays every remaining beat of a step through its own actions. */
export function playStep(step: StoryStep, start: DemoState): DemoState {
  let state = start;
  for (let guard = 0; guard < 20 && !stepDone(step, state); guard += 1) {
    const beat = currentBeat(step, state);
    const action = beat?.action(state);
    if (!beat || !action) break;
    const next = demoReducer(state, action);
    if (next === state) break;
    state = next;
  }
  return state;
}

export function allShopTypes(): readonly ShopTypeId[] {
  return SHOP_TYPE_IDS;
}

/* ------------------------------------------------------------------ */
/* Analytics hook                                                      */
/* ------------------------------------------------------------------ */

export type DemoEvent =
  | { name: "shop_picked"; shopType: ShopTypeId }
  | { name: "step_done"; stepId: string; via: "tap" | "auto" }
  | { name: "story_finished"; shopType: ShopTypeId }
  | { name: "extra_started" | "extra_done"; extraId: ExtraId }
  | { name: "skipped_to_explore"; atStep: number }
  | { name: "cta_clicked"; cta: "start_free" };

export const DEMO_EVENT_NAME = "rh-demo-event";
