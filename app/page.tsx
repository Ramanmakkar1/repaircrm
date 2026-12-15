import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import { isDemoSession } from "@/lib/demo-session";
import { homePath } from "@/lib/prefs";
import { LandingHomeClient } from "@/components/landing-home/landing-home-client";
import { HomeJsonLd } from "@/components/seo/home-json-ld";

const TITLE = "Repair Shop Software: Tickets, POS, Stock | Repairs helper";
const DESCRIPTION =
  "Repair shop software for phone, computer and console shops: check-in, repair tickets, POS, stock and a customer portal. Free in early access, no card.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: "Repairs helper",
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    images: [
      {
        url: "/marketing/repair-shop-software-husky-og.png",
        width: 1200,
        height: 630,
        alt: "Repairs helper: repair shop software for check-in, the bench and pickup",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/marketing/repair-shop-software-husky-og.png"],
  },
  alternates: { canonical: "/" },
};

/**
 * "/" is two pages in one.
 *
 * Signed-in staff land on Counter in either view.
 * Signed-out visitors get the public product page.
 * Reading the session cookie makes this route dynamic, which is what we want:
 * the copyright year and the redirect decision are both evaluated per request.
 */
export default async function RootPage() {
  const session = await getSession();
  if (session && !(await isDemoSession(session))) redirect(await homePath());

  return (
    <>
      {/* WebSite, the operator (Organization) and the product with its real $0 offer. */}
      <HomeJsonLd />
      <LandingHomeClient year={new Date().getFullYear()} />
    </>
  );
}
