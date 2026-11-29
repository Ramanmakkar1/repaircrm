import type { LucideIcon } from "lucide-react";
import { ActionTile } from "@/components/ui/action-tile";
import { artIcon } from "@/components/ui/art";

export type PictureTileProps = {
  href: string;
  title: string;
  detail?: string;
  /** The tile's picture: an ArtKey ("cash-register") or an old picture path, drawn as an icon (components/ui/art.tsx). */
  photo: string;
  /** Count to flag, with its word ("2 ready"), so it never relies on colour alone. */
  alert?: string;
  /** Small round mark on the icon to tell look-alike tiles apart (add vs find). */
  mark?: LucideIcon;
  /** false for the long tail, so Home does not fetch thirty screens nobody is about to open. */
  prefetch?: boolean;
  className?: string;
};

/**
 * The tile every Home screen and hub is built from: an icon you recognise at
 * a glance, a plain name, one line of live detail. It is the shared
 * ActionTile, fed by the hub lists' picture names.
 */
export function PictureTile({ href, title, detail, photo, alert, mark, prefetch, className }: PictureTileProps) {
  return (
    <ActionTile
      href={href}
      icon={artIcon(photo)}
      title={title}
      detail={detail}
      alert={alert}
      mark={mark}
      prefetch={prefetch}
      className={className}
    />
  );
}
