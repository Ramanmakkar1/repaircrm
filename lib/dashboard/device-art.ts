/**
 * The device families in the app's 3D set (public/images/home3d/devices, 256px
 * WebP), used wherever the app shows "a phone", "a laptop" for a repair with no
 * photo of its own. Keyed by the catalog's device picture names, so the
 * catalog's matching (lib/catalog) still decides which family a device is.
 */
export const DEVICE_ART_NAMES = [
  "phone", "tablet", "laptop", "desktop-computer", "television", "game-console",
  "handheld-console", "drone", "smartwatch", "headphones", "earbuds", "camera",
] as const;

const DEVICE_NAMES: ReadonlySet<string> = new Set(DEVICE_ART_NAMES);

/**
 * The 3D picture for a device family, from a bare name ("phone") or the
 * catalog path (/images/products/phone.webp); null for anything else, which
 * keeps its own picture.
 */
export function deviceArt(src: string | null | undefined): string | null {
  if (!src) return null;
  const name = src.startsWith("/") ? /^\/images\/products\/([a-z0-9-]+)\.webp$/.exec(src)?.[1] : src;
  return name && DEVICE_NAMES.has(name) ? `/images/home3d/devices/${name}.webp` : null;
}
