import Link from "next/link";
import { ShoppingCart, type LucideIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";

/**
 * The top of the overview: a warm greeting, where and when, and New sale as a
 * quiet outline. New repair is already in the top bar on every screen, so it
 * is not repeated here: one name, one place, one primary.
 */
export function OverviewHeader({
  greeting,
  firstName,
  shopName,
  branchName,
  dateLabel,
}: {
  greeting: string;
  firstName: string;
  shopName: string;
  branchName: string | null;
  dateLabel: string;
}) {
  const place = branchName ? `${shopName} · ${branchName}` : shopName;
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-title font-semibold">{firstName ? `${greeting}, ${firstName}` : greeting}</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Shop overview</span> · {place} · {dateLabel}
        </p>
      </div>
      <div className="flex w-full sm:w-auto">
        <BigLink href="/pos" icon={ShoppingCart}>
          New sale
        </BigLink>
      </div>
    </header>
  );
}

function BigLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      data-touch-control
      className={cn(
        // nowrap + a tighter phone padding: "New repair" must stay on one line in a half-width button at 390px.
        // 40px on a mouse like every other control; a finger gets 48px (pointer-coarse).
        "inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-semibold pointer-coarse:h-12 sm:w-auto sm:min-w-32 sm:px-4",
        "transition-[background-color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "border border-border-strong bg-surface text-foreground shadow-xs hover:bg-surface-hover",
      )}
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
