"use client";

import * as React from "react";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/components/ui/cn";

export type StatusViewOption = {
  label: string;
  href: string;
  active: boolean;
  count?: number;
};

/**
 * The per-status views of the Repairs list (New, In Progress, Waiting…,
 * Resolved) behind one "Status" pill at the end of the view tabs.
 *
 *   ( Open jobs 9 ) ( Ready for pickup 4 ) ( Needs reply 1 ) ( Overdue 6 ) ( All 14 )  [ Status ▾ ]  Save view
 *
 * Twelve tabs did not fit a laptop's row, and the last ones (and Save view)
 * hid behind the fade with no scrollbar to reach them. The working views stay
 * tabs; the statuses are one choice away. When a status view is open the pill
 * names it and is filled dark like a chosen tab.
 *
 * The options are plain links rendered with the page (hidden until opened), so
 * each status is still a URL, and the menu needs no portal: it drops down from
 * the pill and closes on a pick, a click outside or Escape.
 */
export function StatusViewMenu({
  options,
  label = "Status",
  footer,
}: {
  options: StatusViewOption[];
  /** The pill's word while no status view is open. */
  label?: string;
  /** One quiet link under the statuses ("Import old repairs"). */
  footer?: { label: string; href: string };
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelId = React.useId();
  const active = options.find((option) => option.active) ?? null;

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (options.length === 0) return null;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-touch-control
        onClick={() => setOpen((value) => !value)}
        className={cn(
          // The same 40px pill as a view tab (components/ui/filter-tabs.tsx).
          "inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-[14px] font-medium transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active
            ? "bg-selected font-semibold text-foreground"
            : "text-muted-foreground hover:bg-surface-hover hover:text-foreground aria-expanded:bg-surface-hover aria-expanded:text-foreground",
        )}
      >
        {active ? (
          <>
            <span className="sr-only">{label}: </span>
            {active.label}
          </>
        ) : (
          label
        )}
        <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>

      <nav
        id={panelId}
        aria-label="Status views"
        hidden={!open}
        className="absolute right-0 top-full z-40 mt-1.5 w-max min-w-[14rem] rounded-lg border border-border bg-surface p-1.5 shadow-lg"
      >
        <ul className="flex flex-col">
          {options.map((option) => (
            <li key={`${option.href}|${option.label}`}>
              <Link
                href={option.href}
                aria-current={option.active ? "page" : undefined}
                data-touch-control
                onClick={() => setOpen(false)}
                className={cn(
                  "flex h-9 items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 text-[14px] font-medium text-foreground transition-colors",
                  "hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none",
                )}
              >
                <Check aria-hidden className={cn("size-4 shrink-0", option.active ? "opacity-100" : "opacity-0")} />
                {option.label}
                {typeof option.count === "number" ? (
                  <span className="rf-num ml-auto min-w-5 rounded-full bg-surface-hover px-1.5 py-px text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
                    {option.count}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
        {footer ? (
          <Link
            href={footer.href}
            data-touch-control
            onClick={() => setOpen(false)}
            className="mt-1.5 flex h-9 items-center border-t border-border px-2.5 pl-9 text-[14px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:underline"
          >
            {footer.label}
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
