import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { completeUrl, createPkce, PENDING_TTL_MS, PendingGoogleSignIn, s256, systemBrowserGoogleUrl } from "../src/main/google-auth";

const APP = "https://repairshelper.com";

describe("Google sign-in hand-off, desktop side", () => {
  it("makes an RFC 7636 verifier and its S256 challenge", () => {
    const { verifier, challenge } = createPkce();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).toBe(createHash("sha256").update(verifier).digest("base64url"));
    expect(createPkce().verifier).not.toBe(verifier);
    // RFC 7636 appendix B.
    expect(s256("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });

  it("turns the app's Google link into the system-browser link with the challenge", () => {
    const url = new URL(systemBrowserGoogleUrl(`${APP}/api/auth/google/start?intent=signin&next=%2Fpos`, APP, "c".repeat(43))!);
    expect(url.origin).toBe(APP);
    expect(url.searchParams.get("intent")).toBe("signin");
    expect(url.searchParams.get("next")).toBe("/pos");
    expect(url.searchParams.get("native")).toBe("c".repeat(43));
    expect(url.searchParams.get("app")).toBe("desktop");
  });

  it("refuses anything that is not the shop's own Google start, and profile linking", () => {
    expect(systemBrowserGoogleUrl("https://evil.example/api/auth/google/start", APP, "c".repeat(43))).toBeNull();
    expect(systemBrowserGoogleUrl(`${APP}/login`, APP, "c".repeat(43))).toBeNull();
    expect(systemBrowserGoogleUrl(`${APP}/api/auth/google/start?intent=link`, APP, "c".repeat(43))).toBeNull();
  });

  it("completes in the app window with the verifier, encoded", () => {
    const url = new URL(completeUrl(APP, "a.b.c", "v&x=1"));
    expect(url.pathname).toBe("/api/auth/native/complete");
    expect(url.searchParams.get("handoff")).toBe("a.b.c");
    expect(url.searchParams.get("verifier")).toBe("v&x=1");
  });

  it("keeps one pending sign-in, used once, for ten minutes", () => {
    let now = 1_000_000;
    const pending = new PendingGoogleSignIn(() => now);
    expect(pending.take()).toBeNull();

    const first = pending.start();
    const second = pending.start();
    expect(pending.take()).toBe(second.verifier);
    expect(pending.take()).toBeNull();
    expect(first.verifier).not.toBe(second.verifier);

    pending.start();
    now += PENDING_TTL_MS + 1;
    expect(pending.take()).toBeNull();
  });
});
