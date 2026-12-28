import { PictureTile } from "@/components/counter/picture-tile";
import { catalogEntryByKey } from "@/lib/catalog/match";
import { distinctPhotos, groupPhoto, type StockGroup } from "@/lib/inventory/groups";
import { productImageSource } from "@/lib/inventory/product-images";
import { groupDetail } from "./easy-lists";

export type GroupTile = {
  key: string;
  title: string;
  detail: string;
  photo: string;
  href: string;
};

/**
 * The shelves as picture boxes: "All products" first, then each group, each with
 * a picture and its stock count. `hrefFor` turns a group key into the Stock URL
 * that opens it, so the page keeps owning how a view is spelled in the address bar.
 *
 * A shelf with no picture of its own wears the picture someone chose for one of
 * its products (a key lookup, no matching), before the guess from its name.
 */
export function groupTiles(
  groups: StockGroup[],
  everything: { quantity: number; productIds: string[] },
  hrefFor: (groupKey: string) => string,
  /** Ids of products that are not counted (labour, a bench fee): a shelf of only those says "not counted". */
  uncounted?: ReadonlySet<string>,
): GroupTile[] {
  const picture = (label: string) => productImageSource({ name: label, category: label }).src ?? null;
  const all: StockGroup = { key: "all", label: "All products", ...everything };
  const shelves = [all, ...groups];
  const photos = distinctPhotos(
    shelves.map((item) => ({
      label: item.label,
      photo: groupPhoto(item.key, item.label, (label) => catalogEntryByKey(item.chosenImage)?.image ?? picture(label)),
    })),
  );
  return shelves.map((item, index) => ({
    key: item.key,
    title: item.label,
    detail: groupDetail(
      item.quantity,
      item.productIds.length,
      uncounted ? item.productIds.filter((id) => !uncounted.has(id)).length : item.productIds.length,
    ),
    photo: photos[index],
    href: hrefFor(item.key),
  }));
}

/**
 * Same grid as the Home screen's boxes, so choosing a shelf feels like choosing a Home box.
 *
 * `current` is the key of the shelf being looked at. Its box is outlined, tinted and wears
 * the word "Current" (never colour alone), and the cell says `aria-current` for screen
 * readers, because PictureTile itself has no notion of a selected state.
 */
export function StockGroupTiles({ tiles, current = null }: { tiles: GroupTile[]; current?: string | null }) {
  return (
    <section aria-label="Inventory groups">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
        {tiles.map((tile) => {
          const isCurrent = tile.key === current;
          return (
            <li key={tile.key} className="relative" aria-current={isCurrent ? "true" : undefined}>
              <PictureTile
                href={tile.href}
                title={tile.title}
                detail={tile.detail}
                photo={tile.photo}
                className={isCurrent ? "border-accent bg-accent-soft" : undefined}
                // The pill takes the chevron's place: one trailing element, and the detail keeps its width.
                trailing={
                  isCurrent ? (
                    // Just the word: the outline and tint already mark it, and a narrow tile keeps its detail line.
                    <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[11.5px] font-semibold text-accent-foreground">
                      Current
                    </span>
                  ) : undefined
                }
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
