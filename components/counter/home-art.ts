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
  repairs: `${PRODUCTS}/phone.svg`,
  pickup: `${HOME}/pickup-bag.svg`,
  payment: `${HOME}/card-terminal.svg`,
  addCustomer: `${HOME}/invoice-pad.svg`,
  findCustomer: `${HOME}/customers-cards.svg`,
  appointments: `${HOME}/diary.svg`,
  stock: `${HOME}/parts-bin.svg`,
  lowStock: `${PRODUCTS}/screen-protector.svg`,
  addProduct: `${HOME}/price-tag.svg`,
  purchaseOrders: `${HOME}/delivery-boxes.svg`,
  suppliers: `${HOME}/delivery-van.svg`,
  importStock: `${HOME}/import-folder.svg`,
  money: `${HOME}/cash-register.svg`,
  reports: `${HOME}/report-chart.svg`,
  timeClock: `${HOME}/time-clock.svg`,
  display: `${HOME}/display-screen.svg`,
  marketing: `${HOME}/megaphone.svg`,
  tools: `${HOME}/toolbox.svg`,
  settings: `${HOME}/gears.svg`,
} as const;

export type HomeArtKey = keyof typeof HOME_ART;

export { DEVICE_ART_NAMES, deviceArt } from "@/lib/dashboard/device-art";
