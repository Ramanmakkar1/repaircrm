import type { Metadata } from "next";
import { PHOTOS, type Photo } from "@/components/landing/media";
import Link from "next/link";
import { notFound } from "next/navigation";

import { GUIDES, guideBySlug, sectionId } from "@/components/marketing/content/guides";
import { ClosingCta, FaqSection, Note, HeroPhoto, PageHero, Related, WRAP } from "@/components/marketing/parts";
import { guideLinks, relatedFeatureLinks } from "@/components/marketing/related";
import { DarkCta } from "@/components/landing/ui";
import { PRINT_BASE_CSS } from "@/components/billing/print-styles";
import { RepairTemplateSheet, TEMPLATE_PREVIEW_CSS, templatePath } from "@/components/marketing/repair-templates";
import { MarketingShell } from "@/components/marketing/shell";
import { cn } from "@/components/ui/cn";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { articleSchema, breadcrumbSchema, faqSchema } from "@/lib/seo/schema";
import { OPERATOR, formatLongDate } from "@/lib/seo/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = guideBySlug((await params).slug);
  if (!guide) return {};
  const metadata = pageMetadata({
    title: guide.metaTitle,
    description: guide.metaDescription,
    path: `/guides/${guide.slug}`,
  });
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: guide.published,
      modifiedTime: guide.updated,
    },
  };
}

/** The printable templates show the sheet itself instead. */
const GUIDE_PHOTO: Record<string, Photo> = {
  "what-is-repair-shop-software": PHOTOS.askAloud,
  "repair-intake-checklist": PHOTOS.technician,
  "how-to-price-repairs": PHOTOS.payLaugh,
  "repair-warranty-policy": PHOTOS.frontDesk,
  "unclaimed-repairs-policy": PHOTOS.stockShelf,
  "how-much-do-repairs-cost": PHOTOS.laptopRepair,
  "check-iphone-battery-health-and-replaced-parts": PHOTOS.phoneRepair,
  "how-to-start-a-phone-repair-business": PHOTOS.owner,
};

export default async function GuidePage({ params }: Props) {
  const guide = guideBySlug((await params).slug);
  if (!guide) notFound();
  const path = `/guides/${guide.slug}`;
  const trail = [
    { name: "Guides", path: "/guides" },
    { name: guide.name, path },
  ];
  const others = guide.relatedGuides?.length
    ? guideLinks(guide.relatedGuides)
    : guideLinks(GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 1).map((g) => g.slug));

  return (
    <MarketingShell>
      <JsonLd
        data={[
          breadcrumbSchema(trail),
          articleSchema({
            path,
            headline: guide.h1,
            description: guide.metaDescription,
            published: guide.published,
            updated: guide.updated,
          }),
          faqSchema(guide.faqs),
        ]}
      />
      <PageHero trail={trail} title={guide.h1} lede={<p>{guide.answer}</p>} media={GUIDE_PHOTO[guide.slug] ? <HeroPhoto photo={GUIDE_PHOTO[guide.slug]} /> : undefined}>
        <p className="text-[0.875rem] text-neutral-600">
          By {OPERATOR.name} · Published <time dateTime={guide.published}>{formatLongDate(guide.published)}</time>
          {guide.updated !== guide.published ? (
            <>
              {" "}
              · Updated <time dateTime={guide.updated}>{formatLongDate(guide.updated)}</time>
            </>
          ) : null}
        </p>
        {guide.template ? (
          <DarkCta href={templatePath(guide.template)}>Open the printable template</DarkCta>
        ) : null}
      </PageHero>

      {guide.template ? (
        <section aria-label="The blank template" className={cn(WRAP, "pb-16 sm:pb-20")}>
          <style>{PRINT_BASE_CSS + TEMPLATE_PREVIEW_CSS}</style>
          <div className="print-root rh-template-preview overflow-x-auto">
            <RepairTemplateSheet kind={guide.template} />
          </div>
          <p className="mt-4 text-base text-neutral-700">
            Free to use in your shop. Open the{" "}
            <Link href={templatePath(guide.template)} className="underline underline-offset-4">
              printable version
            </Link>{" "}
            and choose Print, or Save as PDF, in the print dialog. It fits one US Letter or A4 page.
          </p>
        </section>
      ) : null}

      <div className={cn(WRAP, "grid gap-10 pb-16 sm:pb-20 lg:grid-cols-12 lg:gap-14")}>
        <nav aria-label="In this guide" className="lg:col-span-4">
          <div className="rounded-2xl bg-(--site-tray) p-5 sm:p-6 lg:sticky lg:top-24">
            <p className="text-base font-semibold text-neutral-900">In this guide</p>
            <ol className="mt-3 space-y-2 text-base leading-snug">
              {guide.sections.map((section) => (
                <li key={section.heading}>
                  <a href={`#${sectionId(section.heading)}`} className="text-neutral-700 underline-offset-4 hover:underline">
                    {section.heading}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <article className="min-w-0 max-w-[68ch] lg:col-span-8">
          {guide.sections.map((section) => (
            <section key={section.heading} aria-labelledby={sectionId(section.heading)} className="mb-12 scroll-mt-24">
              <h2
                id={sectionId(section.heading)}
                className="scroll-mt-24 text-[1.75rem] font-semibold leading-tight tracking-tight text-neutral-900"
              >
                {section.heading}
              </h2>
              <div className="mt-4 space-y-4 text-[1.0625rem] leading-relaxed text-neutral-700">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.list ? (
                  <ul className="list-disc space-y-2 pl-5">
                    {section.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
                {section.steps ? (
                  <ol className="space-y-4">
                    {section.steps.map((step, i) => (
                      <li key={step.title} className="flex gap-4">
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--site-tray) text-[0.9375rem] font-semibold text-(--site-accent-ink)"
                        >
                          {i + 1}
                        </span>
                        <div>
                          <h3 className="text-[1.0625rem] font-semibold tracking-tight text-neutral-900">{step.title}</h3>
                          <p className="mt-1">{step.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {section.sample ? (
                  <blockquote className="rounded-2xl bg-(--site-tray) p-5 text-base text-neutral-800">
                    {section.sample}
                  </blockquote>
                ) : null}
                {section.links?.length ? (
                  <p>
                    Read next:{" "}
                    {section.links.map((item, i) => (
                      <span key={item.href}>
                        {i > 0 ? " · " : null}
                        <Link href={item.href} className="underline underline-offset-4">
                          {item.label}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
            </section>
          ))}

          <Note title="In Repairs helper">
            <div className="space-y-3">
              {guide.inApp.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <p>
                <Link href="/features" className="underline underline-offset-4">
                  See all features
                </Link>{" "}
                or{" "}
                <Link href="/pricing" className="underline underline-offset-4">
                  how pricing works
                </Link>
                .
              </p>
            </div>
          </Note>
        </article>
      </div>

      <FaqSection faqs={guide.faqs} />
      <Related
        links={[
          ...relatedFeatureLinks(guide.related).slice(0, 2),
          ...others,
        ]}
      />
      <ClosingCta
        title="Run your repair counter on Repairs helper"
        body="Check devices in, track repairs, sell over the counter and keep customers updated. Free during the beta."
      />
    </MarketingShell>
  );
}
