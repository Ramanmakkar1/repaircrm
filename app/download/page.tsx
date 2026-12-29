import Link from "next/link";

import { Band, ClosingCta, FaqSection, HeroActions, Note, PageHero, PointGrid, Related, Stage } from "@/components/marketing/parts";
import { SHOTS } from "@/components/landing/media";
import { CONTACT_LINK, PRICING_LINK, relatedFeatureLinks } from "@/components/marketing/related";
import { MarketingShell } from "@/components/marketing/shell";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema, faqSchema } from "@/lib/seo/schema";

/**
 * Where to get Repairs helper. Honest about availability: the web app is the
 * product today; the Windows PC app (desktop/) and the Android app (mobile/)
 * are built but not public downloads, and the iPhone app is not in the App
 * Store. When a store listing or a public installer exists, link it here and
 * update the FAQ in the same commit.
 */

export const metadata = pageMetadata({
  title: "Download Repair Shop Software | Repairs helper",
  description:
    "Repairs helper runs in any browser today, with nothing to install. Where the Windows PC app and the Android app stand, and what each one adds.",
  path: "/download",
});

const TRAIL = [{ name: "Download", path: "/download" }];

const link = "underline underline-offset-4";

const BROWSER = [
  {
    title: "Any phone, tablet or computer",
    body: "Repairs helper runs in a modern browser such as Chrome, Safari, Edge or Firefox. Sign in at repairshelper.com and the whole app is there.",
  },
  {
    title: "Add it to the home screen",
    body: "On a counter tablet or phone, add Repairs helper to the home screen from the browser menu and it opens full screen like an app.",
  },
  {
    title: "Easy mode for the counter",
    body: "Big New repair and New sale buttons with picture boxes for devices and problems, and Full view with tables for the back office.",
  },
  {
    title: "One account everywhere",
    body: "The counter tablet, the bench computer and your phone all show the same repairs, stock and money, with staff PINs for shared devices.",
  },
];

const WINDOWS = [
  {
    title: "USB phone diagnostics",
    body: "Plug in an iPhone or Android phone, press Diagnose, and save a battery and device health report to the repair.",
  },
  {
    title: "Counter printing",
    body: "Choose a printer for receipts, one for labels, one for repair tickets and one for invoices, and print to each without a dialog.",
  },
  {
    title: "Cash drawer and scanners",
    body: "Open a cash drawer cabled to the receipt printer, and keep barcode scans landing in the app.",
  },
  {
    title: "Shortcuts and updates",
    body: "Keyboard shortcuts for a new repair, the POS and diagnostics, a tray icon, and updates that install on the next restart.",
  },
];

const FAQS = [
  {
    q: "Is there a desktop app to download?",
    a: "A Windows PC app is built, mainly for USB phone diagnostics and counter printing, but it is not a public download yet. Everything else works in the browser on the same computer today.",
  },
  {
    q: "Is there an Android or iPhone app?",
    a: "An Android app and an iPhone app are built but are not yet in Google Play or the App Store. On Android and iPhone, use the browser and add Repairs helper to the home screen.",
  },
  {
    q: "Is Repairs helper free to download?",
    a: "There is nothing to download to get started: create your shop in the browser. Repairs helper is free during the beta, with no credit card.",
  },
  {
    q: "Does it work without an internet connection?",
    a: "No. Repairs helper keeps your shop's records online, so it needs a connection. If the connection drops, it shows an offline screen and carries on when you are back online.",
  },
];

export default function DownloadPage() {
  return (
    <MarketingShell>
      <JsonLd data={[breadcrumbSchema(TRAIL), faqSchema(FAQS)]} />
      <PageHero
        trail={TRAIL}
        title="Download Repairs helper, or start in your browser"
        media={<Stage shot={SHOTS.stockDesktop} height={1280} caption="Stock on the office computer, in the browser, with demo data." priority />}
        lede={
          <p>
            Repairs helper works in the browser on any phone, tablet or computer, with nothing to install. A Windows PC
            app and phone apps are built and being prepared for release. None of them is a public download yet, so this
            page says what each one adds and how to start today.
          </p>
        }
      >
        <HeroActions secondary={{ href: "/features", label: "See all features" }} />
      </PageHero>

      <Band id="browser" title="Available now: the browser app" intro={<p>This is the full product, not a cut-down version.</p>}>
        <PointGrid points={BROWSER} />
      </Band>

      <Band
        id="windows"
        tone="tray"
        title="Windows PC app: coming soon"
        intro={
          <p>
            The PC app is Repairs helper in a window of its own on the counter computer, with what a browser tab cannot
            do at a counter.
          </p>
        }
      >
        <PointGrid points={WINDOWS} />
        <div className="mt-12 max-w-3xl">
          <Note title="Where it stands">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Not a public download yet.</li>
              <li>
                Not yet code-signed, so when it is released Windows may show an unknown publisher warning until signing
                is in place.
              </li>
              <li>
                Phone diagnostics need it; see{" "}
                <Link href="/features/phone-diagnostics" className={link}>
                  phone diagnostics
                </Link>{" "}
                for what it reads.
              </li>
            </ul>
          </Note>
        </div>
      </Band>

      <Band id="phones" title="Android and iPhone apps: coming soon">
        <div className="max-w-3xl space-y-4 text-base leading-relaxed text-neutral-700">
          <p>
            The phone apps open the same Repairs helper as the website, and use the phone&apos;s own camera for
            ticket photos. The Android app is not yet in Google Play, and the iPhone and iPad app is not yet
            in the App Store.
          </p>
          <p>
            Until then, open repairshelper.com in Chrome or Safari and add it to the home screen. Customers never need
            an app: they follow their repair, approve estimates and pay from a link in{" "}
            <Link href="/features/customer-portal" className={link}>
              the customer portal
            </Link>
            .
          </p>
        </div>
      </Band>

      <FaqSection faqs={FAQS} title="Download questions" />
      <Related
        links={[
          ...relatedFeatureLinks(["phone-diagnostics"]),
          PRICING_LINK,
          { ...CONTACT_LINK, body: "Questions about the apps, your shop's account, privacy or security." },
        ]}
      />
      <ClosingCta
        title="Start in your browser today"
        body="Create your shop, check in a test repair and see if it fits. Free during the beta, nothing to install."
      />
    </MarketingShell>
  );
}
