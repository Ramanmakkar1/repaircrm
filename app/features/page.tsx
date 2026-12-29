import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { SHOP_KINDS } from "@/components/landing-home/data";
import { PHOTOS } from "@/components/landing/media";
import { FEATURE_PAGES } from "@/components/marketing/content/features";
import {
  Band,
  ClosingCta,
  HeroActions,
  HeroPhoto,
  PageHero,
  PictureTile,
  PointGrid,
  Related,
} from "@/components/marketing/parts";
import { COMPARE_LINK, DOWNLOAD_LINK, PRICING_LINK } from "@/components/marketing/related";
import { MarketingShell } from "@/components/marketing/shell";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema } from "@/lib/seo/schema";

export const metadata = pageMetadata({
  title: "Repair Shop Management Software Features | Repairs helper",
  description:
    "Repair tickets, estimates and invoices, POS, inventory, a customer portal, an AI assistant and integrations: every Repairs helper feature, explained.",
  path: "/features",
});

const TRAIL = [{ name: "Features", path: "/features" }];

/** Smaller tools that do not need a page of their own. */
const MORE = [
  {
    title: "Appointments",
    body: "Book visits with a customer, a staff member and a location. Reminders go out in the 24 hours before when a sender is set up.",
  },
  {
    title: "Leads",
    body: "Website enquiries and the Book a visit and Get a price requests from your shop page arrive as leads with the device, the problem and contact details, ready to turn into a repair.",
  },
  {
    title: "Time clock",
    body: "Staff clock in and out, and owners can correct entries and export the hours for payroll.",
  },
  {
    title: "Reports",
    body: "Money in after refunds, how people paid, invoices written and paid, repairs in and out, time to fix, best-selling products and refunds, with CSV export.",
  },
  {
    title: "Roles and staff PINs",
    body: "Owner, technician and front-desk roles. Front desk handles intake, customers and billing without settings access. Six-digit PINs switch staff on a shared device.",
  },
  {
    title: "More than one location",
    body: "Open a second store and switch between locations, or view all of them together. Single-location shops never see the switcher.",
  },
  {
    title: "Easy mode and Full view",
    body: "Easy mode gives the counter big picture buttons. Full view adds dense tables for the back office. Both use the same records.",
  },
  {
    title: "Security",
    body: "Two-step sign-in with an authenticator app, recovery codes, and an audit log of sensitive changes.",
  },
];

export default function FeaturesIndexPage() {
  return (
    <MarketingShell>
      <JsonLd data={breadcrumbSchema(TRAIL)} />
      <PageHero
        trail={TRAIL}
        title="Repair shop management software, feature by feature"
        media={<HeroPhoto photo={PHOTOS.counter} focus="82% 45%" />}
        lede={
          <p>
            Repairs helper covers the work of an independent repair shop: checking devices in, fixing them,
            quoting, billing, selling over the counter, keeping stock and keeping customers informed. Each
            page below explains how a feature works and what it needs before you rely on it.
          </p>
        }
      >
        <HeroActions secondary={{ href: "/pricing", label: "See pricing" }} />
      </PageHero>

      <Band id="main-features" tone="tray" wide title="The main parts of the app">
        <ul className="site-tiles">
          {FEATURE_PAGES.map((page) => (
            <li key={page.slug}>
              <PictureTile href={`/features/${page.slug}`} src={page.shot.src} title={page.name} body={page.summary} />
            </li>
          ))}
        </ul>
      </Band>

      <Band id="more" title="Also included">
        <PointGrid points={MORE} />
      </Band>

      <Band id="by-shop" tone="tray" wide title="By type of shop">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
          {SHOP_KINDS.map((kind) => (
            <li key={kind.href}>
              <Link href={kind.href} className="group block font-semibold text-neutral-900">
                <Image src={kind.photo.src} alt="" width={kind.photo.width} height={kind.photo.height} sizes="(min-width: 1024px) 23vw, 50vw" className="aspect-square w-full rounded-2xl object-cover" />
                <span className="flex min-h-12 items-center justify-between gap-2 pt-2 group-hover:text-(--site-accent-ink)">
                  {kind.name} <ArrowRight size={18} aria-hidden="true" className="shrink-0 text-(--site-accent-ink)" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Band>

      <Related links={[PRICING_LINK, COMPARE_LINK, DOWNLOAD_LINK]} title="Before you sign up" />
      <ClosingCta
        title="See it with your own repairs"
        body="Create your shop, check in a test device and run it through to pickup. It is free during the beta."
      />
    </MarketingShell>
  );
}
