import type { WindowBounds } from "../shared/settings";

/**
 * Where a window opens next time. Pure, unit tested.
 *
 * The saved bounds are used only if a useful part of the window (at least
 * 160 x 120 px, including the title bar area) is still on a connected screen;
 * a window saved on a monitor that has since been unplugged opens centred on
 * the primary screen instead of off in nowhere. Size is kept within the
 * minimum and the screen it lands on.
 */

export type Rect = { x: number; y: number; width: number; height: number };

export function restoreBounds(
  saved: WindowBounds | null,
  workAreas: readonly Rect[],
  defaults: { width: number; height: number; minWidth: number; minHeight: number },
): WindowBounds {
  const primary = workAreas[0] ?? { x: 0, y: 0, width: defaults.width, height: defaults.height };
  const fit = (area: Rect, width: number, height: number) => ({
    width: Math.max(Math.min(width, area.width), Math.min(defaults.minWidth, area.width)),
    height: Math.max(Math.min(height, area.height), Math.min(defaults.minHeight, area.height)),
  });

  if (saved) {
    const area = workAreas.find((a) => overlap(a, { x: saved.x, y: saved.y, width: saved.width, height: 120 }) >= 160 * 120);
    if (area) {
      const size = fit(area, saved.width, saved.height);
      const x = Math.min(Math.max(saved.x, area.x - size.width + 160), area.x + area.width - 160);
      const y = Math.min(Math.max(saved.y, area.y), area.y + area.height - 120);
      return { x, y, ...size, maximized: saved.maximized };
    }
  }

  const size = fit(primary, defaults.width, defaults.height);
  return {
    x: Math.round(primary.x + (primary.width - size.width) / 2),
    y: Math.round(primary.y + (primary.height - size.height) / 2),
    ...size,
    maximized: saved?.maximized ?? false,
  };
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}
