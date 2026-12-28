import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import { isDemoSession } from "@/lib/demo-session";
import { isOwnAppUserAgent } from "@/lib/native-app";
import { homePath } from "@/lib/prefs";
import { LandingHome } from "@/components/landing-home/home";
import { HomeJsonLd } from "@/components/seo/home-json-ld";

const TITLE = "Repair Shop Software: Tickets, POS, Stock | Repairs helper";
const DESCRIPTION =
  "Repair shop software for phone, computer and console shops: check-in, repair tickets, POS, stock and a customer portal. Free in beta, no card.";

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
        url: "/marketing/repair-shop-software-share.png",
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
    images: ["/marketing/repair-shop-software-share.png"],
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
  // Inside the phone and desktop apps a signed-out person gets Sign in, not the website.
  if (isOwnAppUserAgent((await headers()).get("user-agent"))) redirect("/login");

  return (
    <>
      {/* WebSite, the operator (Organization) and the product with its real $0 offer. */}
      <HomeJsonLd />
      <LandingHome year={new Date().getFullYear()} />
    </>
  );
}
