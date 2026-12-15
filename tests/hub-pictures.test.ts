import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hubTilePhoto, TOUCH_WORKSPACES, workspaceActions, workspacePhoto } from "@/lib/touch-workspace";
import { OWNER_PANELS } from "@/components/settings/settings-panels";
import { artKeyFromSrc } from "@/components/ui/art";
import { DEVICE_ART_NAMES, deviceArt, HOME_ART } from "@/components/counter/home-art";
import { pictureSrc } from "@/components/ui/art";
import { homeTiles } from "@/components/counter/home-tiles";

const root = path.resolve(__dirname, "..");
const exists = (src: string) => fs.existsSync(path.join(root, "public", src));
/** A tile picture is a name from components/ui/art.tsx (drawn as an icon), or an old picture path that maps to one. */
const drawable = (src: string) => artKeyFromSrc(src) !== null;

describe("every tile on a hub has its own picture", () => {
  it.each(Object.keys(TOUCH_WORKSPACES))("the %s hub", (key) => {
    const hub = TOUCH_WORKSPACES[key];
    // The owner sees every tile, so this is the fullest version of the hub.
    const photos = workspaceActions(hub, "OWNER").map((action) => hubTilePhoto(action, workspacePhoto(key)));
    expect(new Set(photos).size).toBe(photos.length);
    for (const photo of photos) expect(drawable(photo), photo).toBe(true);
  });

  it("Home (all three tabs together, plus Settings and the empty states)", () => {
    const groups = homeTiles({ open: 3, ready: 2, unpaid: 1, low: 4, booked: 5 });
    const photos = [...groups.counter, ...groups.stock, ...groups.shop].map((tile) => tile.picture);
    expect(photos.length).toBeGreaterThanOrEqual(18);
    expect(new Set(photos).size).toBe(photos.length);
    const art = Object.values(HOME_ART);
    expect(new Set(art).size).toBe(art.length);
    for (const photo of [...photos, ...art]) expect(exists(photo), photo).toBe(true);
  });

  it("device families come from the same 3D set, and nothing else is swapped", () => {
    for (const name of DEVICE_ART_NAMES) {
      const src = deviceArt(name);
      expect(src, name).toBe(`/images/home3d/devices/${name}.webp`);
      expect(exists(src as string), name).toBe(true);
      expect(deviceArt(`/images/products/${name}.webp`), name).toBe(src);
      expect(pictureSrc(name), name).toBe(src);
    }
    expect(deviceArt("/images/products/phone-battery.webp")).toBeNull();
    expect(deviceArt("/files/att_1")).toBeNull();
    expect(pictureSrc("/files/att_1")).toBe("/files/att_1");
  });

  it("Settings", () => {
    const photos = OWNER_PANELS.map((panel) => panel.photo).filter((photo): photo is string => Boolean(photo));
    expect(new Set(photos).size).toBe(photos.length);
    for (const photo of photos) expect(drawable(photo) || exists(photo), photo).toBe(true);
  });
});
