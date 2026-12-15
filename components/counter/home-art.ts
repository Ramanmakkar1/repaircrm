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


export { DEVICE_ART_NAMES, deviceArt } from "@/lib/dashboard/device-art";
