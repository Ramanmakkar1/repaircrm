import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined), clientIp: vi.fn(async () => "203.0.113.9") }));
const getSession = vi.fn();
vi.mock("@/lib/auth", () => ({ getSession }));

const { POST } = await import("@/app/api/desktop/pair-code/route");
const { sha256 } = await import("@/lib/desktop/token");

/**
 * POST /api/desktop/pair-code: "Connect with my sign-in" in the desktop app.
 * The code belongs to the web session's shop and person, it is the same
 * one-use ten-minute code as Settings → PC app, and only JSON is accepted.
 */

const SHOP = "cmshopaaaaaaaaaaaaaaaaaa";

function post(body: unknown, contentType = "application/json") {
  return POST(
    new Request("https://example.test/api/desktop/pair-code", {
      method: "POST",
      headers: { "content-type": contentType },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  resetDb();
  getSession.mockReset();
});

describe("POST /api/desktop/pair-code", () => {
  it("makes a code for the signed-in person's own shop", async () => {
    getSession.mockResolvedValue({ shopId: SHOP, userId: "user_7" });
    handlers["desktopDevice.count"] = () => 0;
    handlers["desktopDevice.create"] = () => ({ id: "pc_new" });

    const response = await post({ shopId: "cmshopbbbbbbbbbbbbbbbbbb", userId: "someone_else" });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const { data } = (await response.json()) as { data: { code: string; expiresAt: string } };
    expect(data.code).toMatch(/^[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/);

    const created = callsTo("desktopDevice.create")[0].args.data as Record<string, unknown>;
    expect(created).toMatchObject({ shopId: SHOP, userId: "user_7", pairCodeHash: sha256(data.code.replace("-", "")) });
  });

  it("refuses without a session, and anything but JSON", async () => {
    getSession.mockResolvedValue(null);
    expect((await post({})).status).toBe(401);

    getSession.mockResolvedValue({ shopId: SHOP, userId: "user_7" });
    expect((await post("a=1", "application/x-www-form-urlencoded")).status).toBe(415);
    expect(callsTo("desktopDevice.create")).toEqual([]);
  });

  it("passes on the pairing limits", async () => {
    getSession.mockResolvedValue({ shopId: SHOP, userId: "user_8" });
    handlers["desktopDevice.count"] = () => 50;
    const response = await post({});
    expect(response.status).toBe(409);
    expect(callsTo("desktopDevice.create")).toEqual([]);
  });
});
