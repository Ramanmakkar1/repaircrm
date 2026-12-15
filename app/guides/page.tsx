import { GUIDES } from "@/components/marketing/content/guides";
import { Band, ClosingCta, PageHero, PictureCard, Related } from "@/components/marketing/parts";
import { GUIDE_VISUALS, PAGE_VISUALS } from "@/components/marketing/visuals";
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

const TRAIL = [{ name: "Guides", path: "/guides" }];

export default function GuidesIndexPage() {
  return (
    <MarketingShell>
      <JsonLd data={breadcrumbSchema(TRAIL)} />
      <PageHero
        visual={PAGE_VISUALS.guides}
        trail={TRAIL}
        eyebrow="Guides"
        title="Guides for running a repair shop"
        lede={
          <p>
            Straight answers to the questions that come up at a repair counter: what to record at check-in, how
            to price a repair, what a warranty should cover and what to do when nobody comes back for a device. Plus
            free printable work order and invoice templates, and a checklist for starting a phone repair shop.
          </p>
        }
      />

      <Band id="guides" tone="tray" title="All guides">
        <ul className="grid gap-4 md:grid-cols-2">
          {GUIDES.map((guide) => (
            <li key={guide.slug}>
              <PictureCard
                href={`/guides/${guide.slug}`}
                title={guide.name}
                body={guide.summary}
                visual={GUIDE_VISUALS[guide.slug]}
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
        body="Repairs helper turns these routines into screens: check-in, estimates, warranty tracking and pickup. Free during early access."
      />
    </MarketingShell>
  );
}
