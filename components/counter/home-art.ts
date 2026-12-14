/**
 * Home's pictures: one glossy 3D object per tile, all from one set
 * (public/images/home3d, 768px WebP on a transparent background, sharp at
 * 2x up to 384px), so the
 * screen reads as one family and no two tiles share a picture
 * (tests/hub-pictures.test.ts).
 */
const DIR = "/images/home3d";

export const HOME_ART = {
  repairs: `${DIR}/repairs.webp`,
  pickup: `${DIR}/pickup.webp`,
  payment: `${DIR}/payment.webp`,
  addCustomer: `${DIR}/add-customer.webp`,
  findCustomer: `${DIR}/find-customer.webp`,
  appointments: `${DIR}/appointments.webp`,
  stock: `${DIR}/stock.webp`,
  lowStock: `${DIR}/low-stock.webp`,
  addProduct: `${DIR}/add-product.webp`,
  purchaseOrders: `${DIR}/purchase-orders.webp`,
  suppliers: `${DIR}/suppliers.webp`,
  importStock: `${DIR}/import.webp`,
  money: `${DIR}/money.webp`,
  reports: `${DIR}/reports.webp`,
  timeClock: `${DIR}/time-clock.webp`,
  display: `${DIR}/display.webp`,
  marketing: `${DIR}/marketing.webp`,
  tools: `${DIR}/toolbox.webp`,
  settings: `${DIR}/settings.webp`,
  allClear: `${DIR}/empty-clear.webp`,
  emptyTray: `${DIR}/empty-tray.webp`,
} as const;

export type HomeArtKey = keyof typeof HOME_ART;

/**
 * The device families in the same 3D set (public/images/home3d/devices), used
 * wherever the app shows "a phone", "a laptop" for a repair with no photo of
 * its own. Keyed by the catalog's device picture names.
 */
export const DEVICE_ART_NAMES = [
  "phone", "tablet", "laptop", "desktop-computer", "television", "game-console",
  "handheld-console", "drone", "smartwatch", "headphones", "earbuds", "camera",
] as const;

const DEVICE_NAMES: ReadonlySet<string> = new Set(DEVICE_ART_NAMES);

/**
 * The 3D picture for a device family, from a bare name ("phone") or the old
 * catalog path (/images/products/phone.webp); null for anything else, which
 * keeps its own picture.
 */
export function deviceArt(src: string | null | undefined): string | null {
  if (!src) return null;
  const name = src.startsWith("/") ? /^\/images\/products\/([a-z0-9-]+)\.webp$/.exec(src)?.[1] : src;
  return name && DEVICE_NAMES.has(name) ? `${DIR}/devices/${name}.webp` : null;
}
