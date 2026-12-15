import { FEATURE_PAGES } from "./content/features";
import { GUIDES } from "./content/guides";
import { SOFTWARE_PAGES } from "./content/software";
import type { RelatedLink } from "./parts";

/** Cards linking to feature pages, in the order given. */
export function relatedFeatureLinks(slugs: readonly string[]): RelatedLink[] {
  return slugs.flatMap((slug) => {
    const page = FEATURE_PAGES.find((p) => p.slug === slug);
    return page ? [{ href: `/features/${page.slug}`, title: page.name, body: page.summary }] : [];
  });
}

/** Cards linking to guides, in the order given. */
export function guideLinks(slugs: readonly string[] | undefined): RelatedLink[] {
  return (slugs ?? []).flatMap((slug) => {
    const guide = GUIDES.find((g) => g.slug === slug);
    return guide ? [{ href: `/guides/${guide.slug}`, title: guide.name, body: guide.summary }] : [];
  });
}

/** Cards linking to shop-type pages, in the order given. */
export function softwareLinks(slugs: readonly string[] | undefined): RelatedLink[] {
  return (slugs ?? []).flatMap((slug) => {
    const page = SOFTWARE_PAGES.find((p) => p.slug === slug);
    return page ? [{ href: `/software/${page.slug}`, title: page.name, body: page.metaDescription }] : [];
  });
}

export const DOWNLOAD_LINK: RelatedLink = {
  href: "/download",
  title: "Apps and downloads",
  body: "Use it in the browser today. Where the Windows PC app and the Android app stand, and what each adds.",
};

/** The site-level pages every marketing page can point to. */
export const PRICING_LINK: RelatedLink = {
  href: "/pricing",
  title: "Pricing",
  body: "Free during early access, with no card required. What is included and what costs extra.",
};
export const COMPARE_LINK: RelatedLink = {
  href: "/compare",
  title: "Compared with other software",
  body: "Repairs helper next to other repair shop software, using each company's own published pricing and features.",
};
export const CONTACT_LINK: RelatedLink = {
  href: "/contact",
  title: "Contact",
  body: "Questions before you sign up, support for your shop, privacy and security.",
};
