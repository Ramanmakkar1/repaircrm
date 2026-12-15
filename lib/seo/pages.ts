import { COMPARE_PAGES } from "@/components/marketing/content/compare";
import { FEATURE_PAGES } from "@/components/marketing/content/features";
import { GUIDES } from "@/components/marketing/content/guides";
import { SOFTWARE_PAGES } from "@/components/marketing/content/software";
import { VERSUS } from "@/components/marketing/content/versus";

/**
 * Every indexable public path, in sitemap order. Signed-in screens, the
 * portal and shop-specific pages are deliberately absent.
 */
export const PUBLIC_PATHS: string[] = [
  "/",
  "/features",
  ...FEATURE_PAGES.map((page) => `/features/${page.slug}`),
  ...SOFTWARE_PAGES.map((page) => `/software/${page.slug}`),
  "/free-repair-shop-software",
  "/compare",
  ...COMPARE_PAGES.map((page) => `/compare/${page.slug}`),
  `/compare/${VERSUS.slug}`,
  "/guides",
  ...GUIDES.map((guide) => `/guides/${guide.slug}`),
  "/pricing",
  "/download",
  "/contact",
  "/privacy",
  "/terms",
  "/delete-account",
];

/**
 * When a page that has no date in its content data was last substantially
 * changed. Update the date in the same commit as the change; leave a page out
 * rather than give it a date it does not have.
 */
const STATIC_DATES: Record<string, string> = {
  "/": "2026-12-14",
  "/features": "2026-12-14",
  "/free-repair-shop-software": "2026-12-14",
  "/compare": "2026-12-14",
  "/guides": "2026-12-14",
  "/pricing": "2026-12-14",
  "/download": "2026-12-14",
};

/**
 * Real content dates for the sitemap: when a page was last updated, or when
 * a comparison's competitor details were last checked. Pages without a date
 * of their own are left undated rather than given an invented one.
 */
export const PATH_DATES: Record<string, string> = Object.fromEntries(
  [
    ...Object.entries(STATIC_DATES),
    ...FEATURE_PAGES.map((page) => [`/features/${page.slug}`, page.updated]),
    ...SOFTWARE_PAGES.map((page) => [`/software/${page.slug}`, page.updated]),
    ...GUIDES.map((guide) => [`/guides/${guide.slug}`, guide.updated]),
    ...COMPARE_PAGES.map((page) => [`/compare/${page.slug}`, page.checked]),
    [`/compare/${VERSUS.slug}`, VERSUS.checked],
  ].filter((entry): entry is [string, string] => Boolean(entry[1])),
);
