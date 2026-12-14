import type { ReactNode } from "react";

import { SiteFooter } from "@/components/landing/footer";
import { Navbar, type NavTone } from "@/components/landing/hero/navbar";
import { cn } from "@/components/ui/cn";
import { PUBLIC_SCOPE } from "./scope";

/**
 * The frame for every signed-out page that is not the landing page: sign in,
 * create a shop, password help, feedback, Privacy, Terms, the 404 and the
 * customer portal's front door. Same type, pill buttons, header and footer as
 * the landing page, so leaving "/" never feels like leaving the product.
 *
 * The header and footer are the website's own (components/landing), the same
 * pair the home page and the marketing pages draw.
 */

export const SUPPORT_EMAIL = "support@repairshelper.com";

export function PublicSite({
  children,
  actions,
  className,
  tone = "light",
}: {
  children: ReactNode;
  /** Right side of the header. Default: Sign in and Start free. */
  actions?: ReactNode;
  className?: string;
  /** `stage` when the page opens on the dark 3D stage (the 404). */
  tone?: NavTone;
}) {
  return (
    <div id="top" className={cn(PUBLIC_SCOPE, "flex min-h-dvh w-full flex-1 flex-col bg-background text-(--site-ink)", className)}>
      <a href="#main" className="public-skip">
        Skip to content
      </a>
      <header className="contents">
        <Navbar tone={tone} actions={actions} />
      </header>
      <main id="main" className="flex w-full flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/** An inline text link with a 44px hit area that does not break the line. */
export const INLINE_LINK = "public-inline-link";
