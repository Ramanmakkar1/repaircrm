import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ getSession: vi.fn(async () => null) }));

const { GET } = await import("@/app/api/auth/google/start/route");
const { verifyState } = await import("@/lib/google/oidc");

/**
 * GET /api/auth/google/start from the web sign-in button: the redirect to
 * Google must carry this app's client id, the callback on this app's own
 * origin, PKCE (S256) and a signed state, and the flow cookie must be set.
 * With no Google keys it must come back to /login with a sentence, not crash.
 */
describe("Google sign-in from the web", () => {
  afterEach(() => vi.unstubAllEnvs());

  describe("with keys", () => {
    beforeEach(() => {
      vi.stubEnv("AUTH_SECRET", "test-secret-that-is-long-enough-for-signed-oauth-state");
      vi.stubEnv("GOOGLE_CLIENT_ID", "repairpilot-test.apps.googleusercontent.com");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-client-secret");
      vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://repairpilot.example");
    });

    it("sends the browser to Google with a complete, verifiable request", async () => {
      const response = await GET(new Request("https://repairpilot.example/api/auth/google/start?intent=signin&next=/tickets"));
      expect(response.status).toBe(307);
      const location = new URL(response.headers.get("location") ?? "");
      expect(location.origin).toBe("https://accounts.google.com");
      const q = location.searchParams;
      expect(q.get("client_id")).toBe("repairpilot-test.apps.googleusercontent.com");
      expect(q.get("redirect_uri")).toBe("https://repairpilot.example/api/auth/google/callback");
      expect(q.get("response_type")).toBe("code");
      expect(q.get("scope")).toContain("openid");
      expect(q.get("code_challenge_method")).toBe("S256");
      expect(q.get("code_challenge")).toBeTruthy();
      expect(q.get("nonce")).toBeTruthy();
      expect(await verifyState(q.get("state"))).toBeTruthy();
      expect(response.headers.get("set-cookie") ?? "").toMatch(/HttpOnly/i);
    });

    it("refuses an unknown intent back to /login", async () => {
      const response = await GET(new Request("https://repairpilot.example/api/auth/google/start?intent=nonsense"));
      expect(new URL(response.headers.get("location") ?? "").search).toBe("?google=bad-request");
    });
  });

  it("without keys, goes back to /login saying Google is not set up", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    const response = await GET(new Request("https://repairpilot.example/api/auth/google/start"));
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("google")).toBe("not-configured");
  });
});
