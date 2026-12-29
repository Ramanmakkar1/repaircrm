import { PHOTOS } from "@/components/landing/media";
import { GUIDES } from "@/components/marketing/content/guides";
import { Band, ClosingCta, PageHero, PageRow, PictureTile, Related } from "@/components/marketing/parts";
import { COMPARE_LINK, PRICING_LINK } from "@/components/marketing/related";
import { MarketingShell } from "@/components/marketing/shell";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema } from "@/lib/seo/schema";
import { formatLongDate } from "@/lib/seo/site";

export const metadata = pageMetadata({
  title: "Repair Shop Guides and Free Templates | Repairs helper",
  description:
    "Practical guides and free printable templates for repair shops: pricing, intake, work orders, invoices, warranties and starting a phone repair shop.",
  path: "/guides",
});

/** Three to start with, each led by a photograph; the rest are a list. */
const FEATURED = [
  { slug: "repair-intake-checklist", photo: PHOTOS.phoneRepair.src },
  { slug: "how-to-price-repairs", photo: PHOTOS.payment.src },
  { slug: "how-to-start-a-phone-repair-business", photo: PHOTOS.devices.src },
];

const TRAIL = [{ name: "Guides", path: "/guides" }];

export default function GuidesIndexPage() {
  return (
    <MarketingShell>
      <JsonLd data={breadcrumbSchema(TRAIL)} />
      <PageHero
        trail={TRAIL}
        title="Guides for running a repair shop"
        lede={
          <p>
            Straight answers to the questions that come up at a repair counter: what to record at check-in, how
            to price a repair, what a warranty should cover and what to do when nobody comes back for a device. Plus
            free printable work order and invoice templates, and a checklist for starting a phone repair shop.
          </p>
        }
      />

      <Band id="start" wide title="Good ones to start with">
        <ul className="site-tiles">
          {FEATURED.map(({ slug, photo }) => {
            const guide = GUIDES.find((g) => g.slug === slug);
            return guide ? (
              <li key={slug}>
                <PictureTile photo href={`/guides/${slug}`} src={photo} title={guide.name} body={guide.summary} />
              </li>
            ) : null;
          })}
        </ul>
      </Band>

      <Band id="guides" tone="tray" title="More guides and templates">
        <ul className="border-t border-neutral-300">
          {GUIDES.filter((guide) => !FEATURED.some((f) => f.slug === guide.slug)).map((guide) => (
            <li key={guide.slug}>
              <PageRow
                href={`/guides/${guide.slug}`}
                title={guide.name}
                body={guide.summary}
                meta={
                  <>
                    Updated <time dateTime={guide.updated}>{formatLongDate(guide.updated)}</time>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      </Band>

      <Related
        links={[
          { href: "/features", title: "All features", body: "Every part of the app, with what each one needs before you rely on it." },
          PRICING_LINK,
          COMPARE_LINK,
        ]}
      />
      <ClosingCta
        title="Put it into practice"
        body="Repairs helper turns these routines into screens: check-in, estimates, warranty tracking and pickup. Free during the beta."
      />
    </MarketingShell>
  );
}
