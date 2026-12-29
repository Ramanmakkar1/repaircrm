"use client";

import Link from "next/link";
import { Check, ChevronDown, Users, UserX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initialsOf } from "./calendar-meta";
import type { StaffChip } from "./staff-chips";

/**
 * The staff filter as one 40px button on the toolbar ("Staff: Everyone"), for a
 * laptop and up, where the chip row under the toolbar costs a whole band of the
 * screen. Each person is a link, the same hrefs as StaffChips, so the filter is
 * still deep-linkable and the chosen one carries `aria-current`. Tinted once a
 * person is chosen, like every secondary filter.
 */
export function StaffMenu({ chips, className, compact = false }: { chips: StaffChip[]; className?: string; /** A phone: the icon, and the person's initials once one is chosen. */ compact?: boolean }) {
  if (chips.length <= 2) return null;
  const active = chips.find((chip) => chip.active) ?? chips[0];
  const filtered = active.key !== "all";

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="lg"
          className={cn(
            "h-10 max-w-[16rem] px-3.5 text-[14px] [&_svg]:size-4",
            filtered && "border-accent/40 bg-accent-soft text-accent-soft-foreground hover:bg-accent-soft",
            className,
          )}
        >
          <Users aria-hidden className={filtered ? undefined : "text-muted-foreground"} />
          <span className={cn("font-medium", filtered ? undefined : "text-muted-foreground", compact && "sr-only")}>Staff:</span>
          {compact && filtered && active.key !== "unassigned" ? <span aria-hidden>{initialsOf(active.label)}</span> : null}
          <span className={cn("min-w-0 truncate", compact && "sr-only")}>{active.label}</span>
          <ChevronDown aria-hidden className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[14rem]">
        <DropdownMenuLabel className="text-[12.5px] font-medium">Whose appointments</DropdownMenuLabel>
        {chips.map((chip) => (
          <DropdownMenuItem key={chip.key} asChild className="min-h-9 text-[14px]">
            <Link href={chip.href} scroll={false} aria-current={chip.active ? "true" : undefined}>
              <span
                aria-hidden
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-soft-foreground"
              >
                {chip.key === "all" ? (
                  <Users className="size-3.5" />
                ) : chip.key === "unassigned" ? (
                  <UserX className="size-3.5" />
                ) : (
                  initialsOf(chip.label)
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{chip.label}</span>
              {chip.active ? <Check aria-hidden className="size-4 shrink-0 text-accent-soft-foreground" /> : null}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
