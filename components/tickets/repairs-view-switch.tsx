import Link from "next/link";
import { Columns3, List } from "lucide-react";

import { cn } from "@/components/ui/cn";
import type { RepairsView } from "./tickets-href";

/**
 * Board or List, as two links (the URL is the state, so either view can be
 * bookmarked and Back flips it back). Calm: the chosen one is tinted, not
 * black, so the header keeps New repair as its one primary.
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
  /** Easy mode: 48px targets. */
  easy?: boolean;
}) {
  const options = [
    { id: "board" as const, label: "Board", href: boardHref, icon: Columns3 },
    { id: "list" as const, label: "List", href: listHref, icon: List },
  ];
  return (
    <nav aria-label="Show repairs as" className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-surface p-0.5 max-sm:w-full">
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
              // A phone gives it the whole row, each half one thumb wide.
              "inline-flex items-center justify-center gap-1.5 rounded-md font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:flex-1",
              easy ? "h-12 px-4 text-body [&_svg]:size-5" : "h-9 px-3 text-label pointer-coarse:min-h-11 [&_svg]:size-4",
              active ? "bg-accent-soft text-accent-soft-foreground" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
            )}
          >
            <Icon aria-hidden />
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}
