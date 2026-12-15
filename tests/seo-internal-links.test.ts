import { describe, expect, it } from "vitest";

import { COMPARE_PAGES } from "@/components/marketing/content/compare";
import { FEATURE_PAGES } from "@/components/marketing/content/features";
import { GUIDES } from "@/components/marketing/content/guides";
import { SOFTWARE_PAGES } from "@/components/marketing/content/software";
import type { ContentSection } from "@/components/marketing/content/sections";
import { VERSUS } from "@/components/marketing/content/versus";
import { PATH_DATES, PUBLIC_PATHS } from "@/lib/seo/pages";

const featureSlugs = new Set(FEATURE_PAGES.map((page) => page.slug));
const guideSlugs = new Set(GUIDES.map((guide) => guide.slug));
const publicPaths = new Set(PUBLIC_PATHS);

/** Every internal href written into page data. */
function dataLinks(): string[] {
  const hrefs: string[] = [];
  const fromSections = (sections: { links?: { href: string }[] }[] | undefined) =>
    sections?.forEach((section) => section.links?.forEach((link) => hrefs.push(link.href)));
  for (const guide of GUIDES) fromSections(guide.sections);
  for (const page of FEATURE_PAGES) fromSections(page.sections);
  for (const page of SOFTWARE_PAGES) fromSections(page.sections);
  for (const page of COMPARE_PAGES) fromSections(page.sections);
  fromSections(VERSUS.sections as ContentSection[]);
  return hrefs.filter((href) => href.startsWith("/"));
}

describe("internal links in page data", () => {
  it("point at related features and guides that exist", () => {
    for (const page of [...FEATURE_PAGES, ...SOFTWARE_PAGES]) {
      for (const slug of page.related) expect(featureSlugs, `${page.slug} -> ${slug}`).toContain(slug);
      for (const slug of page.guides ?? []) expect(guideSlugs, `${page.slug} -> ${slug}`).toContain(slug);
    }
    for (const guide of GUIDES) {
      for (const slug of guide.related) expect(featureSlugs, `${guide.slug} -> ${slug}`).toContain(slug);
      for (const slug of guide.relatedGuides ?? []) {
        expect(guideSlugs, `${guide.slug} -> ${slug}`).toContain(slug);
        expect(slug).not.toBe(guide.slug);
      }
    }
  });

  it("only link to indexable public pages", () => {
    for (const href of dataLinks()) expect(publicPaths, href).toContain(href.split("#")[0]);
  });
});

describe("sitemap paths", () => {
  it("include the new pages and keep noindex pages out", () => {
    for (const path of [
      "/download",
      "/features/phone-diagnostics",
      "/features/parts-ordering",
      "/compare/repaircms-alternative",
      "/compare/repairshopr-vs-repairdesk",
      "/guides/how-much-do-repairs-cost",
      "/guides/repair-work-order-template",
      "/guides/repair-invoice-template",
    ]) {
      expect(publicPaths, path).toContain(path);
    }
    for (const path of ["/demo", "/login", "/signup", "/templates/repair-work-order", "/templates/repair-invoice"]) {
      expect(publicPaths, path).not.toContain(path);
    }
    expect(PUBLIC_PATHS.length).toBe(publicPaths.size);
  });

  it("date only public pages, with ISO dates", () => {
    for (const [path, date] of Object.entries(PATH_DATES)) {
      expect(publicPaths, path).toContain(path);
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
