import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hubTilePhoto, TOUCH_WORKSPACES, workspaceActions, workspacePhoto } from "@/lib/touch-workspace";
import { OWNER_PANELS } from "@/components/settings/settings-panels";
import { artKeyFromSrc } from "@/components/ui/art";

const root = path.resolve(__dirname, "..");
const exists = (src: string) => fs.existsSync(path.join(root, "public", src));
/** A tile picture is a name from components/ui/art.tsx (drawn as an icon), or an old picture path that maps to one. */
const drawable = (src: string) => artKeyFromSrc(src) !== null;

/** The tile pictures on Home, read from the page source (the tiles are built inline there). */
function homePhotos(): string[] {
  const source = fs.readFileSync(path.join(root, "app/(app)/counter/page.tsx"), "utf8");
  const dirs: Record<string, string> = { PRODUCTS: "/images/products", HOME: "/images/home", CATALOG: "/images/catalog" };
  return [...source.matchAll(/photo: `\$\{(\w+)\}\/([\w-]+\.webp)`/g)].map(([, dir, file]) => `${dirs[dir]}/${file}`);
}

describe("every tile on a hub has its own picture", () => {
  it.each(Object.keys(TOUCH_WORKSPACES))("the %s hub", (key) => {
    const hub = TOUCH_WORKSPACES[key];
    // The owner sees every tile, so this is the fullest version of the hub.
    const photos = workspaceActions(hub, "OWNER").map((action) => hubTilePhoto(action, workspacePhoto(key)));
    expect(new Set(photos).size).toBe(photos.length);
    for (const photo of photos) expect(drawable(photo), photo).toBe(true);
  });

  it("Home (replaces stock-photo grid with tailored icon cards)", () => {
    expect(homePhotos()).toHaveLength(0);
  });

  it("Settings", () => {
    const photos = OWNER_PANELS.map((panel) => panel.photo).filter((photo): photo is string => Boolean(photo));
    expect(new Set(photos).size).toBe(photos.length);
    for (const photo of photos) expect(drawable(photo) || exists(photo), photo).toBe(true);
  });
});
