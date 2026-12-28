import Link from "next/link";
import type { Metadata } from "next";

import { INLINE_LINK, PublicSite } from "@/components/public/public-site";

export const metadata: Metadata = {
  title: "Page not found · Repairs helper",
};

/**
 * Every link that goes nowhere: a mistyped address, an old window sticker, a
 * shop page or check-in desk that is not switched on (those call notFound() so
 * an unused shop link reads exactly like one that never existed).
 *
 * Home is the one main way out; customers hunting for a repair get the portal
 * and staff get Sign in.
 */
export default function NotFound() {
  return (
    <PublicSite>
      <section aria-labelledby="nf-title" className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center px-5 py-20 sm:px-8">
        <h1 id="nf-title" className="public-title">
          We can&apos;t find that page
        </h1>
        <p className="mt-4 max-w-[46ch] text-lead leading-relaxed text-(--site-muted)">
          The link may be old or have a typo in it. Pick where you want to go.
        </p>
        <div className="mt-8 flex flex-col items-start gap-x-6 gap-y-2 sm:flex-row sm:items-center">
          <Link href="/" className="public-button">
            Go to the home page
          </Link>
          <Link href="/portal" className={INLINE_LINK}>
            Check your repair
          </Link>
          <Link href="/login" className={INLINE_LINK}>
            Shop staff: sign in
          </Link>
        </div>
      </section>
    </PublicSite>
  );
}
