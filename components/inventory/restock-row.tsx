import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { ArtIcon } from "@/components/ui/art";
import { cn } from "@/components/ui/cn";

export type RestockLink = {
  key: string;
  title: string;
  detail: string;
  href: string;
  /** Decorative /images/home art ("delivery-boxes"), drawn as an icon chip — never a product photo. */
  photo: string;
  /** A count worth noticing, with its word ("3 running low"): never a bare red dot. */
  alert?: boolean;
  current?: boolean;
};

/**
 * The way from Stock to buying more, one tap from the Stock list: "Running low",
 * "Orders" and "Suppliers" as a row of compact cards in the same anatomy as the
 * group tiles below (40px icon chip, name and one line, a quiet chevron), so
 * the two rows read as one system. Owners only, like the purchasing pages they open.
 */
export function RestockRow({ links, className }: { links: RestockLink[]; className?: string }) {
  return (
    <nav aria-label="Restock" className={className}>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {links.map((link) => (
          <li key={link.key}>
            <Link
              href={link.href}
              data-touch-control
              aria-current={link.current ? "page" : undefined}
              className={cn(
                "flex min-h-[72px] items-center gap-3 rounded-xl border bg-surface px-4 py-3.5 transition-[border-color,background-color] duration-150",
                "motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                link.current ? "border-accent ring-1 ring-accent" : "border-border hover:border-border-strong hover:bg-surface-hover",
              )}
            >
              <ArtIcon art={link.photo} size="lg" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] font-semibold leading-snug">{link.title}</span>
                <span className={cn("line-clamp-2 text-[13px] leading-snug", link.alert ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {link.detail}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-faint-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
