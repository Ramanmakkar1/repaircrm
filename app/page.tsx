import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import { isDemoSession } from "@/lib/demo-session";
import { homePath } from "@/lib/prefs";
import { LandingHomeClient } from "@/components/landing-home/landing-home-client";
import { JsonLd } from "@/components/seo/json-ld";
import { WEBSITE_SCHEMA, SOFTWARE_SCHEMA } from "@/lib/public-site";
import { organizationSchema } from "@/lib/seo/schema";

const TITLE = "Repair Shop Software for Check-in, Sales and Stock | Repairs helper";
const DESCRIPTION =
  "Manage repairs, sales, inventory and customer updates in one app built for phone, computer and device repair shops. Works on phone, tablet and desktop. Free during early access.";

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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(WEBSITE_SCHEMA).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(SOFTWARE_SCHEMA).replace(/</g, "\\u003c"),
        }}
      />
      {/* Who operates the product, so search engines can tie the brand to a business. */}
      <JsonLd data={organizationSchema()} />
      <LandingHomeClient year={new Date().getFullYear()} />
    </>
  );
}
