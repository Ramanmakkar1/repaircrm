"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";

import { setLocationCookie } from "@/lib/location-actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ICONS } from "@/components/ui/icons";
import { cn } from "@/components/ui/cn";

/** MapPin, not a storefront — a storefront is this app's *supplier* glyph. */
const LocationIcon = ICONS.location;

export type SwitcherLocation = { id: string; name: string };

/** Matches lib/location.ts — the "don't filter" sentinel. */
const ALL = "all";

/** What the "everything" choice is called: the shop owner's word, not a filter's. */
export const ALL_SHOPS_LABEL = "All shops";

/**
 * Which shop the app is showing, in the controls row.
 *
 * Rendered ONLY when the shop has two or more active locations, so a
 * single-store shop never sees a control it would have to think about. The
 * choice is a cookie, not a URL parameter: it should survive clicking through
 * to a repair and back, and it should be the same tomorrow morning when the
 * same person opens the same tablet at the same counter.
 */
export function LocationSwitcher({
  locations,
  currentId,
  compact = false,
  tone = "bar",
  title,
}: {
  locations: SwitcherLocation[];
  /** "all", or the id of the branch currently in view. */
  currentId: string;
  compact?: boolean;
  /** "rail": the top row of the block at the foot of the sidebar. */
  tone?: "bar" | "rail" | "title";
  /** The shop's name, over the branch: the phone's top bar, where the name itself opens the choice. */
  title?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  const current = locations.find((location) => location.id === currentId);
  const label = current ? current.name : ALL_SHOPS_LABEL;

  function choose(next: string) {
    if (next === currentId) return;
    const name = next === ALL ? ALL_SHOPS_LABEL.toLowerCase() : locations.find((location) => location.id === next)?.name ?? "that shop";
    startTransition(async () => {
      try {
        await setLocationCookie(next);
        router.refresh();
        // Lists change under the person's hands: say why.
        toast.success(`Showing ${name}`);
      } catch {
        toast.error("Could not switch shop. Try again.");
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={pending}
          className={cn(
            tone === "title"
              ? "-ml-2 flex min-h-12 min-w-0 items-center gap-1 rounded-lg pl-2 pr-1 text-left transition-colors"
              : tone === "rail"
              ? "flex h-10 w-full min-w-0 items-center gap-2.5 px-2.5 text-left text-label font-semibold text-rail-foreground-strong transition-colors hover:bg-rail-hover focus-visible:ring-inset"
              : compact
              ? "flex h-5 max-w-[11rem] items-center gap-1 rounded-sm text-xs text-muted-foreground transition-colors"
              : "flex min-h-10 min-w-10 max-w-[8.5rem] items-center justify-center gap-1.5 rounded-lg px-2.5 text-[14px] font-medium text-foreground transition-colors sm:max-w-[14rem]",
            tone === "rail" ? null : "hover:bg-surface-hover",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
            "disabled:opacity-60",
          )}
          aria-label={`Shop: ${label}. Change shop`}
        >
          {tone === "title" ? (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-[15px] font-bold tracking-tight text-foreground">{title}</span>
              <span className="truncate text-[12.5px] text-muted-foreground">{label}</span>
            </span>
          ) : null}
          {compact || tone === "title" ? null : <LocationIcon aria-hidden className={cn("size-[18px] shrink-0", tone === "rail" ? "mx-[5px] text-rail-foreground" : "text-muted-foreground")} />}
          {tone === "title" ? null : <span className={cn("truncate", tone === "rail" ? "flex-1" : compact ? null : "hidden min-[400px]:inline")}>{label}</span>}
          <ChevronDown aria-hidden className={cn("size-4 shrink-0", tone === "rail" ? "text-rail-foreground" : "text-muted-foreground")} />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align={tone === "title" ? "start" : "end"} className="min-w-64">
        <DropdownMenuLabel className="text-[14px]">Show work from</DropdownMenuLabel>
        <DropdownMenuSeparator />

        {locations.map((location) => (
          <Choice
            key={location.id}
            label={location.name}
            selected={currentId === location.id}
            onSelect={() => choose(location.id)}
          />
        ))}
        <DropdownMenuSeparator />
        <Choice
          label={ALL_SHOPS_LABEL}
          hint="Every shop together"
          selected={currentId === ALL}
          onSelect={() => choose(ALL)}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Choice({
  label,
  hint,
  selected,
  onSelect,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <DropdownMenuItem onSelect={onSelect} className="min-h-12 justify-between gap-3 text-body">
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-semibold">{label}</span>
        {hint ? <span className="truncate text-label font-normal text-muted-foreground">{hint}</span> : null}
      </span>
      {selected ? (
        <span className="flex shrink-0 items-center gap-1 text-label font-semibold text-foreground">
          <Check aria-hidden className="size-4" /> Showing
        </span>
      ) : null}
    </DropdownMenuItem>
  );
}
