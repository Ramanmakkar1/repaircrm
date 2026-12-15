#!/usr/bin/env node
/**
 * Tell the IndexNow search engines (Bing, Yandex, Seznam, Naver and others)
 * that the public pages changed, so new and updated pages are crawled within
 * hours instead of on the next routine visit. Bing's index also feeds Copilot
 * and ChatGPT search. Run it after a release that adds or changes pages:
 *
 *   npm run seo:indexnow              submit every URL in the live sitemap
 *   npm run seo:indexnow -- --dry-run show what would be sent
 *   npm run seo:indexnow -- --only=/download,/guides/repair-invoice-template
 *                                     submit just these paths (after a small change)
 *   npm run seo:indexnow -- --dry-run --sitemap=http://localhost:3033/sitemap.xml
 *                                     check a local or preview build's sitemap; its
 *                                     paths are mapped onto the live origin
 *
 * (In Git Bash, prefix MSYS_NO_PATHCONV=1 so the --only paths are not rewritten.)
 *
 * Submit only after the release is live: the engines crawl what they are sent.
 * The key is public by design: the engines fetch /<key>.txt (in public/) to
 * check the request came from the site itself. Google does not use IndexNow;
 * it reads the sitemap submitted in Search Console.
 */
import { pathToFileURL } from "node:url";

const ORIGIN = "https://repairshelper.com";
export const INDEXNOW_KEY = "563c7d042cc78e68c5a5d8fde64ffad6";

/** Every <loc> in a sitemap document. */
export function sitemapUrls(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => match[1]);
}

/** The value of a `--name=value` argument, if given. */
function option(argv, name) {
  const arg = argv.find((item) => item.startsWith(`--${name}=`));
  return arg ? arg.slice(name.length + 3) : undefined;
}

/** Live URLs to submit: the given paths, or every page in the sitemap, on ORIGIN. */
export async function urlsToSubmit(argv, fetchImpl = fetch) {
  const only = option(argv, "only");
  if (only) {
    return only
      .split(",")
      .map((path) => path.trim())
      .filter((path) => path.startsWith("/"))
      .map((path) => `${ORIGIN}${path}`);
  }
  const sitemapUrl = option(argv, "sitemap") ?? `${ORIGIN}/sitemap.xml`;
  const sitemap = await fetchImpl(sitemapUrl);
  if (!sitemap.ok) throw new Error(`${sitemapUrl} returned ${sitemap.status}`);
  // A local or preview sitemap carries its own origin; submit the same paths on the live site.
  return sitemapUrls(await sitemap.text()).map((url) => {
    const { pathname, search } = new URL(url);
    return `${ORIGIN}${pathname}${search}`;
  });
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const urlList = await urlsToSubmit(process.argv.slice(2));
  if (urlList.length === 0) throw new Error("No URLs to submit");

  const body = { host: new URL(ORIGIN).host, key: INDEXNOW_KEY, keyLocation: `${ORIGIN}/${INDEXNOW_KEY}.txt`, urlList };
  if (dryRun) {
    console.log(JSON.stringify(body, null, 2));
    return;
  }
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  // 200 = accepted; 202 = accepted, key check still pending.
  console.log(`IndexNow answered ${res.status} for ${urlList.length} URLs`);
  if (res.status >= 400) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
