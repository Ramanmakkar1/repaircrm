import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ getSession: vi.fn(async () => null) }));

const { GET } = await import("@/app/api/auth/google/start/route");
const { verifyState } = await import("@/lib/google/oidc");

/**
 * GET /api/auth/google/start as the desktop app calls it: the system browser
 * opens it with the app's S256 challenge and `app=desktop`, so the callback
 * hands the session back through repairshelper:// (lib/google/native-handoff.ts).
 */

const challenge = createHash("sha256").update("d".repeat(64)).digest("base64url");

async function stateOf(query: string) {
  const response = await GET(new Request(`https://repairpilot.example/api/auth/google/start?${query}`));
  expect(response.status).toBe(307);
  const location = new URL(response.headers.get("location") ?? "");
  expect(location.hostname).toBe("accounts.google.com");
  return verifyState(location.searchParams.get("state"));
}

describe("Google sign-in started by the desktop app", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", "test-secret-that-is-long-enough-for-signed-oauth-state");
    vi.stubEnv("GOOGLE_CLIENT_ID", "repairpilot-test.apps.googleusercontent.com");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-client-secret");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://repairpilot.example");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("carries app=desktop with the challenge", async () => {
    const state = await stateOf(`intent=signin&next=%2Fcounter&native=${challenge}&app=desktop`);
    expect(state).toMatchObject({ native: challenge, nativeApp: "desktop", next: "/counter" });
  });

  it("ignores app=desktop without a valid challenge, and other app values", async () => {
    expect((await stateOf("intent=signin&app=desktop"))?.nativeApp).toBeUndefined();
    expect((await stateOf("intent=signin&native=short&app=desktop"))?.native).toBeUndefined();
    expect((await stateOf(`intent=signin&native=${challenge}&app=evil`))?.nativeApp).toBeUndefined();
    expect((await stateOf(`intent=signin&native=${challenge}`))?.native).toBe(challenge);
  });
});
