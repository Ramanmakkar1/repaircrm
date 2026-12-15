import { describe, expect, it } from "vitest";

import { urlsToSubmit } from "../scripts/indexnow.mjs";

const xml = `<?xml version="1.0"?><urlset><url><loc>http://localhost:3033/</loc></url><url><loc>http://localhost:3033/download</loc></url></urlset>`;
const fakeFetch = async () => new Response(xml);

describe("scripts/indexnow.mjs", () => {
  it("maps a local sitemap's paths onto the live origin", async () => {
    const urls = await urlsToSubmit(["--sitemap=http://localhost:3033/sitemap.xml"], fakeFetch);
    expect(urls).toEqual(["https://repairshelper.com/", "https://repairshelper.com/download"]);
  });

  it("submits only the given paths with --only", async () => {
    const urls = await urlsToSubmit(["--only=/download, /guides/repair-invoice-template"], fakeFetch);
    expect(urls).toEqual(["https://repairshelper.com/download", "https://repairshelper.com/guides/repair-invoice-template"]);
  });
});
