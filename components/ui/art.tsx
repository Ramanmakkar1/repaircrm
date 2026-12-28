import {
  Activity,
  Aperture,
  ArrowLeftRight,
  Banknote,
  BarChart3,
  Battery,
  BatteryCharging,
  Boxes,
  Cable,
  CalendarDays,
  Camera,
  CircuitBoard,
  Clock,
  Cpu,
  CreditCard,
  Disc3,
  Drone,
  Droplets,
  Fan,
  FilePlus2,
  FolderInput,
  Gamepad,
  Gamepad2,
  HardDrive,
  Headphones,
  Inbox,
  Joystick,
  Keyboard,
  Laptop,
  Layers,
  Lightbulb,
  Bug,
  MapPin,
  Megaphone,
  MessagesSquare,
  Mic,
  Microscope,
  Monitor,
  MonitorOff,
  MonitorSmartphone,
  Move3d,
  Package,
  Package2,
  PackageSearch,
  Plug,
  PlugZap,
  Power,
  Printer,
  ReceiptText,
  Rotate3d,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Speaker,
  SprayCan,
  Tablet,
  Tag,
  Toolbox,
  Truck,
  Tv,
  Usb,
  Users,
  Volume2,
  Wallet,
  Watch,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { catalogEntryByKey } from "@/lib/catalog/match";
import { deviceArt } from "@/lib/dashboard/device-art";
import { cn } from "./cn";
import { IconChip, type IconChipSize, type IconTone } from "./chip";

/**
 * The app's pictures, as icons.
 *
 * Home tiles, hubs, setup steps, settings, empty states and the check-in boxes
 * used to show stock photos shot on white, which turned into white squares in
 * Dark mode. Each of those pictures now has a name here and is drawn as one
 * icon in a tinted square (IconChip), so every screen reads the same in both
 * themes. The names are the old photo files' names, so a list that still says
 * "/images/home/cash-register.webp" keeps working through `artKeyFromSrc`.
 *
 * Real pictures of real things (a product's own photo, a customer's device
 * photo, a shop logo) are NOT art: they stay photos (see ProductPhotoFrame).
 */
export const ART = {
  // counter and money
  "card-terminal": CreditCard,
  "cash-register": Banknote,
  "price-tag": Tag,
  "invoice-pad": ReceiptText,
  "pickup-bag": ShoppingBag,
  "wallet-case": Wallet,
  printer: Printer,
  // people and planning
  "customers-cards": Users,
  diary: CalendarDays,
  "time-clock": Clock,
  megaphone: Megaphone,
  inbox: Inbox,
  "new-quote": FilePlus2,
  "switch-staff": ArrowLeftRight,
  "find-part": PackageSearch,
  "gaming-headset": MessagesSquare,
  microphone: Mic,
  "report-chart": BarChart3,
  gears: Settings,
  "display-screen": Monitor,
  "import-folder": FolderInput,
  "usb-flash-drive": Usb,
  // stock
  "parts-bin": Boxes,
  "delivery-boxes": Package,
  "delivery-van": Truck,
  "screen-protector": ShieldCheck,
  "tracker-tag": MapPin,
  // the bench
  "repair-tools": Wrench,
  toolbox: Toolbox,
  microscope: Microscope,
  // devices
  phone: Smartphone,
  tablet: Tablet,
  laptop: Laptop,
  keyboard: Keyboard,
  television: Tv,
  smartwatch: Watch,
  "game-console": Gamepad2,
  drone: Drone,
  "display-assembly": MonitorSmartphone,
  "phone-battery": BatteryCharging,
  "charging-port": PlugZap,
  charger: Plug,
  "desktop-computer": Monitor,
  "handheld-console": Gamepad,
  "game-controller": Gamepad2,
  "analog-stick": Joystick,
  "console-cooling-fan": Fan,
  "hdmi-port": Cable,
  "usb-c-cable": Cable,
  "circuit-board": CircuitBoard,
  "tv-main-board": CircuitBoard,
  "tv-power-board": Power,
  "tv-backlight-strips": Lightbulb,
  "tv-remote": Tv,
  camera: Camera,
  "camera-module": Aperture,
  "back-glass": Layers,
  "clear-case": Shield,
  earbuds: Headphones,
  headphones: Headphones,
  "earpiece-speaker": Volume2,
  "drone-battery": Battery,
  "drone-camera-gimbal": Rotate3d,
  "drone-controller": Gamepad2,
  "drone-motor": Cpu,
  "drone-propellers": Move3d,
  "parts-box": Package2,
  // problems (the check-in's problem boxes)
  "water-damage": Droplets,
  "unlock-service": Bug, // virus / malware
  "external-hard-drive": HardDrive,
  "pc-power-supply": Power,
  "laptop-lcd": MonitorOff,
  loudspeaker: Speaker,
  "laptop-keyboard": Keyboard,
  "disc-drive": Disc3,
  multimeter: Activity,
  "cleaning-kit": SprayCan,
  motherboard: CircuitBoard,
} as const satisfies Record<string, LucideIcon>;

export type ArtKey = keyof typeof ART;

export function isArtKey(value: string | null | undefined): value is ArtKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(ART, value);
}

/** Decorative photo folders. A picture from here is always art, never a real item. */
const DECORATIVE = /\/images\/(?:home|products)\/([a-z0-9-]+)\.webp$/;
/**
 * The art for a picture reference: an ArtKey as-is, an old decorative photo
 * path (/images/home, /images/products) by its file name, or null for a real
 * photo (a product's catalog shot, an upload), which stays a photo.
 */
export function artKeyFromSrc(src: string | null | undefined): ArtKey | null {
  if (!src) return null;
  if (isArtKey(src)) return src;
  const decorative = DECORATIVE.exec(src)?.[1];
  if (decorative) return isArtKey(decorative) ? decorative : "toolbox";
  return null;
}

/** Any picture in the app's picture library (/images/<folder>/<name>.webp). */
const LIBRARY = /\/images\/[a-z]+\/([a-z0-9-]+)\.webp$/;

/**
 * For the check-in boxes only (device and problem tiles, and the picture
 * chooser that feeds them): a library picture whose name has an icon is drawn
 * as that icon, so a grid never mixes icons with photos. Product screens use
 * `artKeyFromSrc`, which leaves a product's own catalog shot as a photo.
 */
export function artKeyForBox(src: string | null | undefined): ArtKey | null {
  const strict = artKeyFromSrc(src);
  if (strict || !src) return strict;
  const name = LIBRARY.exec(src)?.[1];
  return name && isArtKey(name) ? name : null;
}

/** The decorative Home pictures (/public/images/home): hub and empty-state art, never a device or part. */
const HOME_PICTURES = new Set([
  "card-terminal", "cash-register", "customers-cards", "delivery-boxes", "delivery-van", "diary", "display-screen", "gears",
  "import-folder", "invoice-pad", "megaphone", "parts-bin", "pickup-bag", "price-tag", "report-chart", "time-clock", "toolbox",
]);

/**
 * The real photo for a device or part picture reference, or null when there is
 * none. Devices and parts are shown as their photos (on `.rf-photo-frame`, a
 * light frame in both themes), the way the app first drew them: a path is
 * returned as-is, and a bare picture name ("phone", "charging-port",
 * "water-damage", "toolbox") is found in the catalog (/images/products and
 * /images/catalog) or among the Home pictures.
 */
export function pictureSrc(src: string | null | undefined): string | null {
  const value = src?.trim();
  if (!value) return null;
  // A device family has one photo; everything else keeps its picture.
  const device = deviceArt(value);
  if (device) return device;
  if (value.startsWith("/")) return value;
  const entry = catalogEntryByKey(value);
  if (entry) return deviceArt(entry.image) ?? entry.image;
  return HOME_PICTURES.has(value) ? `/images/home/${value}.webp` : null;
}

/** A Home hub picture (decorative art, drawn as an icon), as opposed to a device or part photo. */
export function isHomeArt(src: string | null | undefined): boolean {
  if (!src) return false;
  return /\/images\/home\//.test(src) || (HOME_PICTURES.has(src) && !catalogEntryByKey(src));
}

/** The icon for a picture reference, with a calm fallback so nothing renders blank. */
export function artIcon(src: string | null | undefined, fallback: LucideIcon = Toolbox): LucideIcon {
  const key = artKeyFromSrc(src);
  return key ? ART[key] : fallback;
}

/**
 * A picture reference drawn as an icon tile. Accent-tinted by default (it is
 * what a tile is about); pass a status tone only when the tile is about that
 * status.
 */
export function ArtIcon({
  art,
  size = "xl",
  tone = "accent",
  className,
}: {
  art: string | null | undefined;
  size?: IconChipSize;
  tone?: IconTone;
  className?: string;
}) {
  return <IconChip icon={artIcon(art)} size={size} tone={tone} className={cn(className)} />;
}
