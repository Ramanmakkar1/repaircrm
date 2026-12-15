/**
 * Which browser permissions a page in the app window gets. Pure, unit tested;
 * src/main/security.ts installs it on the web session.
 *
 * Only the shop's own Repairs helper is asked about at all, and it gets only:
 *   media          the camera (photos of a phone, barcode scanning by camera)
 *                  and the microphone (dictating notes) — audio/video only,
 *                  never screen capture;
 *   notifications  "new repair", "ready for pickup" and the like;
 *   clipboard-sanitized-write   the "Copy" buttons (write only: a page can never
 *                  READ the clipboard).
 * Everything else (geolocation, MIDI, HID/USB/serial devices, screen capture,
 * pointer lock, idle detection, …) is refused, and every other site is refused
 * everything.
 */

export const ALLOWED_PERMISSIONS = ["media", "notifications", "clipboard-sanitized-write"] as const;

export type PermissionQuestion = {
  permission: string;
  /** The page asking (requestingUrl / the frame's URL). */
  url: string;
  /** For "media": what it wants. */
  mediaTypes?: readonly string[];
};

export function permissionAllowed(q: PermissionQuestion, appOrigin: string): boolean {
  let origin: string;
  try {
    origin = new URL(q.url).origin;
  } catch {
    return false;
  }
  if (origin !== appOrigin) return false;
  if (!(ALLOWED_PERMISSIONS as readonly string[]).includes(q.permission)) return false;
  if (q.permission === "media") {
    const types = q.mediaTypes ?? [];
    return types.every((t) => t === "audio" || t === "video");
  }
  return true;
}
