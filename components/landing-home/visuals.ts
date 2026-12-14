/**
 * The home page's pictures, all made for it: real app screens inside glossy
 * 3D device frames rendered with Codex (public/marketing/3d/app-screens, built by
 * compositing the live app's screenshots into the frames' displays), and
 * photographs of technicians at work generated with Codex
 * (public/marketing/photos). Width and height are the files' own.
 */
export type Picture = { src: string; w: number; h: number; alt: string };

const SCREEN = "/marketing/3d/app-screens";
const tablet = (name: string, alt: string): Picture => ({ src: `${SCREEN}/${name}-tablet.webp`, w: 1343, h: 978, alt });
const phone = (name: string, alt: string): Picture => ({ src: `${SCREEN}/${name}-phone.webp`, w: 637, h: 1284, alt });

export const SCREENS = {
  counterTablet: tablet("counter", "The Repairs helper Home screen on a counter tablet: New repair, New sale, what needs you today and picture tiles for every area."),
  repairsTablet: tablet("repairs", "A repair in Repairs helper on a tablet: the device, its status steps, the customer's contact buttons and the next action."),
  salesTablet: tablet("sales", "The Repairs helper POS on a tablet: picture tiles for accessories on the left, the basket and payment buttons on the right."),
  stockTablet: tablet("stock", "Repairs helper Stock on a tablet: parts grouped with pictures and live counts on hand."),
  checkinTablet: tablet("checkin", "The guided check-in on a tablet: pick the kind of device, then the fault, then the customer."),
  overviewTablet: tablet("overview", "The Repairs helper Shop overview: today's and this week's takings, money owed and repairs on the bench by status."),
  stockLaptop: { src: `${SCREEN}/stock-laptop.webp`, w: 1400, h: 829, alt: "Repairs helper Stock on a laptop: groups of parts with counts on hand, running low, orders and suppliers." },
  counterPhone: phone("counter", "Repairs helper Home on a phone."),
  jobPhone: phone("job", "A repair open on a phone, with Call and Text buttons and the status steps."),
  portalPhone: phone("portal", "An invoice on a phone, ready to pay."),
} as const;

export { PHOTOS } from "@/components/stage/photos";
