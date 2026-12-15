import { describe, expect, it } from "vitest";

import { bytesMatchType, mismatchReason } from "@/components/tickets/attachment-meta";

/**
 * QA HE-29: a text file renamed .png was stored as a photo. The upload now
 * checks the first bytes against the type it claims (lib/storage storeUpload).
 */

const bytes = (...values: (number | string)[]) =>
  new Uint8Array(values.flatMap((v) => (typeof v === "string" ? Array.from(v, (c) => c.charCodeAt(0)) : [v])));

describe("bytesMatchType", () => {
  it("accepts real images and PDFs", () => {
    expect(bytesMatchType("image/png", bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a, 0, 0))).toBe(true);
    expect(bytesMatchType("image/jpeg", bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
    expect(bytesMatchType("image/gif", bytes("GIF89a"))).toBe(true);
    expect(bytesMatchType("image/webp", bytes("RIFF", 0, 0, 0, 0, "WEBPVP8 "))).toBe(true);
    expect(bytesMatchType("image/heic", bytes(0, 0, 0, 0x18, "ftypheic"))).toBe(true);
    expect(bytesMatchType("application/pdf", bytes("%PDF-1.7"))).toBe(true);
    expect(bytesMatchType("application/zip", bytes("PK", 3, 4))).toBe(true);
  });

  it("refuses a text file renamed .png or .pdf", () => {
    const text = bytes("hello, this is not a picture");
    expect(bytesMatchType("image/png", text)).toBe(false);
    expect(bytesMatchType("image/jpeg", text)).toBe(false);
    expect(bytesMatchType("application/pdf", text)).toBe(false);
  });

  it("refuses a binary file renamed .txt, and passes plain text", () => {
    expect(bytesMatchType("text/plain", bytes(0x89, "PNG", 0, 0))).toBe(false);
    expect(bytesMatchType("text/plain", bytes("ERROR 42 at boot\n"))).toBe(true);
  });

  it("says why in plain words", () => {
    expect(mismatchReason("photo.png", "image/png")).toBe("photo.png isn't really a PNG image, so it wasn't added.");
    expect(mismatchReason("scan.pdf", "application/pdf")).toBe("scan.pdf isn't really a PDF, so it wasn't added.");
  });
});
