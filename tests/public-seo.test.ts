import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/auth", () => ({ getSession: async () => null }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/components/landing-home/home", () => ({ LandingHome: () => null }));
vi.mock("@/components/ui/toaster", () => ({ AppToaster: () => null }));
import RootPage, { metadata } from "@/app/page";
import { metadata as defaults } from "@/app/layout";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { PATH_DATES } from "@/lib/seo/pages";

describe("public search metadata", () => {
  it("describes the product and opts the homepage into search with a share image", () => {
    expect(metadata.title).toContain("Repair Shop Software");
    expect(metadata.description).toMatch(/^Repair shop software for /);
    // Bing flags descriptions past ~155 characters.
    expect(String(metadata.description).length).toBeLessThanOrEqual(155);
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(metadata.alternates).toEqual({ canonical: "/" });
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(defaults.robots).toEqual({ index: false, follow: true });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "/",
      images: [
        {
          url: "/marketing/repair-shop-software-share.png",
          width: 1200,
          height: 630,
        },
      ],
    });
  });
  it("renders parseable, truthful website structured data on the public root", async () => {
    const out = renderToStaticMarkup(await RootPage());
    const json = out.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    )?.[1];
    expect(json).toBeTruthy();
    expect(JSON.parse(json!)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Repairs helper",
      url: `${PUBLIC_SITE_URL}/`,
    });
  });
  it("describes browser software without inventing reviews or ratings", async () => {
    const out = renderToStaticMarkup(await RootPage());
    const schemas = [...out.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
    expect(schemas.map((schema) => schema["@type"])).toEqual(["WebSite", "Organization", "WebApplication"]);
    const app = schemas[2];
    expect(app).toMatchObject({ "@type": "WebApplication", name: "Repairs helper", applicationCategory: "BusinessApplication", operatingSystem: "Web browser" });
    // The real early-access offer, so search engines do not have to guess the price.
    expect(app).toMatchObject({ offers: { "@type": "Offer", price: "0" } });
    expect(app).not.toHaveProperty("aggregateRating");
    expect(app).not.toHaveProperty("review");
  });
  it("lists only public pages and allows the assets needed to render them", () => {
    const urls = sitemap().map((item) => item.url);
    expect(urls[0]).toBe(`${PUBLIC_SITE_URL}/`);
    for (const path of ["/pricing", "/features", "/contact", "/compare/repairshopr-alternative", "/privacy", "/terms"])
      expect(urls).toContain(`${PUBLIC_SITE_URL}${path}`);
    expect(new Set(urls).size).toBe(urls.length);
    // Only pages with a real content date (guides, comparisons) carry one.
    for (const item of sitemap()) {
      const path = item.url.slice(PUBLIC_SITE_URL.length) || "/";
      expect(item.lastModified).toBe(PATH_DATES[path]);
    }
    expect(sitemap().filter((item) => item.lastModified).length).toBeGreaterThan(0);
    const rules = robots();
    expect(rules.sitemap).toBe(`${PUBLIC_SITE_URL}/sitemap.xml`);
    const disallow = (Array.isArray(rules.rules) ? rules.rules[0] : rules.rules).disallow as string[];
    expect(disallow).toContain("/api/");
    // Public pages, their images and opted-in shop pages must stay crawlable.
    for (const open of ["/pricing", "/features", "/s/", "/marketing/screens/", "/shop-logo/", "/login", "/signup"])
      expect(disallow.some((rule) => !rule.endsWith("$") && open.startsWith(rule))).toBe(false);
  });
});
