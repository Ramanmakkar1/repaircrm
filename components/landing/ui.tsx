import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { cn } from "@/components/ui/cn";

/** Inline heading phrase, using the same typeface as its surrounding heading. */
export function Serif({ children }: { children: ReactNode }) {
  return <span className="site-serif">{children}</span>;
}

/**
 * A full-width section. `white` or the cool slate `tray`;
 * sections alternate between the two so the page keeps its rhythm.
 * Put a <Container> inside for the content column.
 */
export function Panel({
  id,
  labelledBy,
  tone = "white",
  className,
  children,
}: {
  id?: string;
  labelledBy: string;
  tone?: "white" | "tray";
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "site-panel relative scroll-mt-4 overflow-hidden py-16 sm:py-20 lg:py-24",
        tone === "white" ? "bg-white" : "bg-(--site-tray)",
        className,
      )}
    >
      {children}
    </section>
  );
}

/**
 * The one website column (.site-wrap in frame.css).
 */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("site-wrap", className)}>
      {children}
    </div>
  );
}

/** The pill used for every primary action, same anatomy (and arrow) as the hero button. */
export function DarkCta({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("site-button", className)}>
      {children}
      <ArrowRight aria-hidden="true" size={17} />
    </Link>
  );
}

/** A small brand-blue dot used as a list marker. */
export function Dot() {
  return (
    <span
      aria-hidden="true"
      className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-(--site-accent)"
    />
  );
}
