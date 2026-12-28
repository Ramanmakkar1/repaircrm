import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The help a developer copies must name the headers we really send (the rebrand had turned them into "X-Repairs helper-…"). */

const read = (file: string) => readFileSync(file, "utf8");
const sent = [...read("lib/jobs/webhooks.ts").matchAll(/"(X-[^"]+)":/g)].map((match) => match[1]);

describe("webhook headers in the help", () => {
  it("are legal header names", () => {
    expect(sent).toHaveLength(3);
    for (const name of sent) expect(name).toMatch(/^[A-Za-z0-9-]+$/);
  });

  it.each(["components/settings/webhooks-card.tsx", "app/api/v1/route.ts"])("%s names only headers we send", (file) => {
    const named = read(file).match(/X-Repair[A-Za-z ]*-[A-Z][a-z]+/g) ?? [];
    expect(named.length).toBeGreaterThan(0);
    for (const name of named) expect(sent).toContain(name);
  });
});
