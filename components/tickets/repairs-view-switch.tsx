import Link from "next/link";
import { Columns3, List } from "lucide-react";

import { cn } from "@/components/ui/cn";
import type { RepairsView } from "./tickets-href";

/**
 * Board or List, as two links (the URL is the state, so either view can be
 * bookmarked and Back flips it back). The chosen one is filled dark like every
 * chosen tab in the app; blue stays New repair's alone.
 */
export function RepairsViewSwitch({
  view,
  boardHref,
  listHref,
  easy = false,
}: {
  view: RepairsView;
  boardHref: string;
  listHref: string;
  /** Easy mode: 40px overall with a mouse (a touch screen's Easy workspace lifts each half to 48px). */
  easy?: boolean;
}) {
  const options = [
    { id: "board" as const, label: "Board", href: boardHref, icon: Columns3 },
    { id: "list" as const, label: "List", href: listHref, icon: List },
  ];
  return (
    <nav aria-label="Show repairs as" className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-surface p-0.5">
      {options.map((option) => {
        const active = option.id === view;
        const Icon = option.icon;
        return (
          <Link
            key={option.id}
            href={option.href}
            aria-current={active ? "page" : undefined}
            data-touch-control
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:px-2.5",
              easy ? "h-8.5 px-3.5 text-[14px] [&_svg]:size-4" : "h-9 px-3 text-label pointer-coarse:min-h-11 [&_svg]:size-4",
              // Chosen = the app's one quiet "selected" tint (the tabs, the rail); black stays for the primary button.
              active ? "bg-selected text-foreground" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
            )}
          >
            {/* A phone shares the title's row: the two words are enough there. */}
            <Icon aria-hidden className="max-sm:hidden" />
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}
