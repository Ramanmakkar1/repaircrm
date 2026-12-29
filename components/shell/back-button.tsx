"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronLeft, Home } from "lucide-react";
import { screenName, workspaceBack } from "@/lib/touch-workspace";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { backTarget, readTrail, recordVisit, subscribeTrail } from "./back-trail";

/** Records each screen (with its filters) as the person moves around. Renders nothing. */
export function BackTrailRecorder() {
  const path = usePathname();
  const search = useSearchParams();
  const query = search?.toString() ?? "";
  React.useEffect(() => {
    recordVisit(query ? `${path}?${query}` : path);
  }, [path, query]);
  return null;
}

/** Where Back goes from this screen: the last screen in this visit, else the one above it. */
export function useBackHref(path: string): string {
  return React.useSyncExternalStore(
    subscribeTrail,
    () => backTarget(readTrail(), path),
    // The server has no trail: render the parent, then switch once the trail is read.
    () => workspaceBack(path),
  );
}

/**
 * The shell's Back and Home. Back says where it goes ("Back to Repairs") and
 * goes there with the list's filters intact. When Back would only go Home,
 * there is one Home button instead of two buttons doing the same job.
 */
export function BackHomeControls({ path }: { path: string }) {
  const href = useBackHref(path);
  const name = screenName(href);
  const backIsHome = href.split(/[?#]/)[0] === "/counter";
  return (
    <>
      <Button
        variant="outline"
        asChild
        // A phone: a plain chevron and the name of where it goes. From sm: the outline button.
        className={cn(
          "min-h-10 min-w-10 max-sm:-ml-3 max-sm:min-h-12 max-sm:min-w-12 max-sm:gap-0.5 max-sm:border-0 max-sm:bg-transparent max-sm:px-2 max-sm:text-[16px] max-sm:shadow-none sm:px-4",
          backIsHome && "sm:hidden",
        )}
      >
        <Link href={href} aria-label={`Back to ${name}`} data-touch-control data-nav-back="">
          <ChevronLeft aria-hidden className="size-6 sm:hidden" />
          <ArrowLeft aria-hidden className="size-5 max-sm:hidden" />
          <span aria-hidden className="min-w-0 truncate sm:hidden">{name}</span>
          <span aria-hidden className="hidden sm:inline md:hidden">Back</span>
          <span aria-hidden className="hidden max-w-[14rem] truncate md:inline">Back to {name}</span>
        </Link>
      </Button>
      <Button
        variant={backIsHome ? "outline" : "ghost"}
        asChild
        // From md the sidebar has Home, so this button is a phone-sized tablet's shortcut only.
        className="hidden min-h-12 px-4 sm:inline-flex md:hidden"
      >
        <Link href="/counter" data-touch-control>
          <Home aria-hidden className="size-5" />
          Home
        </Link>
      </Button>
    </>
  );
}
