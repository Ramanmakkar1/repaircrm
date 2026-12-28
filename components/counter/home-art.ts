/**
 * Home's pictures: one studio photo per tile, all from the app's own set
 * (public/images/home and public/images/products, 768px WebP on white, plain
 * and unbranded), the same family as the devices, the parts and the stock. No
 * two tiles share a picture (tests/hub-pictures.test.ts). An empty screen gets
 * a plain icon, never one of these.
 */
const HOME = "/images/home";
const PRODUCTS = "/images/products";

export const HOME_ART = {
  repairs: `${PRODUCTS}/phone.webp`,
  pickup: `${HOME}/pickup-bag.webp`,
  payment: `${HOME}/card-terminal.webp`,
  addCustomer: `${HOME}/invoice-pad.webp`,
  findCustomer: `${HOME}/customers-cards.webp`,
  appointments: `${HOME}/diary.webp`,
  stock: `${HOME}/parts-bin.webp`,
  lowStock: `${PRODUCTS}/screen-protector.webp`,
  addProduct: `${HOME}/price-tag.webp`,
  purchaseOrders: `${HOME}/delivery-boxes.webp`,
  suppliers: `${HOME}/delivery-van.webp`,
  importStock: `${HOME}/import-folder.webp`,
  money: `${HOME}/cash-register.webp`,
  reports: `${HOME}/report-chart.webp`,
  timeClock: `${HOME}/time-clock.webp`,
  display: `${HOME}/display-screen.webp`,
  marketing: `${HOME}/megaphone.webp`,
  tools: `${HOME}/toolbox.webp`,
  settings: `${HOME}/gears.webp`,
} as const;

export type HomeArtKey = keyof typeof HOME_ART;

export { DEVICE_ART_NAMES, deviceArt } from "@/lib/dashboard/device-art";
