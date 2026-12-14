import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { calls, callsTo, handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("@/lib/events", () => ({ emitTicketEvent: vi.fn(), emitCustomerEvent: vi.fn() }));
const audit = vi.fn(async () => undefined);
vi.mock("@/lib/audit", () => ({ audit, clientIp: vi.fn(async () => "203.0.113.9") }));
vi.mock("@/lib/location", () => ({ shopDefaultLocationId: vi.fn(async () => null) }));
vi.mock("@/lib/sequence", () => ({ withNextNumber: vi.fn(async (_shop: string, _kind: string, create: (n: number) => unknown) => create(1042)) }));

const { sha256, mintPairCode, normalizePairCode, isDesktopTokenShape } = await import("@/lib/desktop/token");
const { createPairCode, revokeDesktopDevice } = await import("@/lib/desktop/pairing");
const { POST: pair } = await import("@/app/api/desktop/pair/route");
const { POST: postDiagnostic } = await import("@/app/api/desktop/diagnostics/route");
const { GET: searchTicketsRoute, POST: createTicketRoute } = await import("@/app/api/desktop/tickets/route");
const { GET: me } = await import("@/app/api/desktop/me/route");
const { iosReadings } = await import("@/lib/diagnostics/ios");
const { listTicketDiagnostics, loadDiagnostic, loadPortalDiagnostics } = await import("@/lib/diagnostics/store");

/**
 * The PC app's API: pairing, token auth, and the tenant boundary on every
 * query the diagnostics feature makes. The db is the recording fake from
 * tests/helpers/db-mock.ts, so the assertions are on the WHERE clauses
 * themselves, not on what a real database happened to return.
 */

const SHOP = "cmshopaaaaaaaaaaaaaaaaaa";
const OTHER_SHOP = "cmshopbbbbbbbbbbbbbbbbbb";
const TOKEN = `rhd_${"a1".repeat(20)}`;
const NOW = new Date("2026-12-14T12:00:00Z");

const fixture = (name: string) =>
  readFileSync(fileURLToPath(new URL(`./fixtures/diagnostics/${name}`, import.meta.url)), "utf8");

const readings = iosReadings({
  info: fixture("ios-ideviceinfo.txt"),
  diskUsage: fixture("ios-disk-usage.txt"),
  batteryDomain: fixture("ios-battery-domain.txt"),
  batteryIoreg: fixture("ios-battery-ioreg.xml"),
});

function req(path: string, init: { method?: string; body?: unknown; token?: string | null } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (init.token !== null) headers.authorization = `Bearer ${init.token ?? TOKEN}`;
  return new Request(`https://example.test${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

function signedIn(over: Record<string, unknown> = {}) {
  handlers["desktopDevice.findUnique"] = (args) =>
    (args.where as { tokenHash?: string }).tokenHash === sha256(TOKEN)
      ? {
          id: "pc_1",
          shopId: SHOP,
          userId: "user_1",
          revokedAt: null,
          lastUsedAt: NOW,
          user: { active: true, role: "TECH", name: "Sam Tech", shopId: SHOP },
          ...over,
        }
      : null;
  handlers["desktopDevice.updateMany"] = () => ({ count: 1 });
}

beforeEach(() => {
  resetDb();
  audit.mockClear();
});

describe("tokens and pair codes", () => {
  it("mints codes from an unambiguous alphabet and accepts them typed loosely", () => {
    const { code, display, codeHash } = mintPairCode();
    expect(code).toMatch(/^[2-9A-HJKMNP-TV-Z]{8}$/);
    expect(display).toBe(`${code.slice(0, 4)}-${code.slice(4)}`);
    expect(codeHash).toBe(sha256(code));
    expect(normalizePairCode(` ${display.toLowerCase()} `)).toBe(code);
    expect(normalizePairCode("OOOO-1111")).toBeNull();
    expect(normalizePairCode("ABC")).toBeNull();
    expect(isDesktopTokenShape(TOKEN)).toBe(true);
    expect(isDesktopTokenShape("rfk_" + "a".repeat(40))).toBe(false);
  });

  it("stores only the hash of a new code, on the session's shop and user", async () => {
    handlers["desktopDevice.count"] = () => 0;
    handlers["desktopDevice.create"] = () => ({ id: "pc_new" });
    const result = await createPairCode({ shopId: SHOP, userId: "user_1" }, NOW);
    expect(result.ok).toBe(true);
    const data = callsTo("desktopDevice.create")[0].args.data as Record<string, unknown>;
    expect(data).toMatchObject({ shopId: SHOP, userId: "user_1" });
    if (result.ok) {
      expect(JSON.stringify(data)).not.toContain(result.code.replace("-", ""));
      expect(data.pairCodeHash).toBe(sha256(result.code.replace("-", "")));
    }
    for (const call of callsTo("desktopDevice.count")) {
      expect((call.args.where as Record<string, unknown>).shopId).toBe(SHOP);
    }
  });
});

describe("POST /api/desktop/pair", () => {
  const pending = {
    id: "pc_1",
    shopId: SHOP,
    userId: "user_1",
    pairExpiresAt: new Date(Date.now() + 60_000),
    tokenHash: null,
    revokedAt: null,
    user: { name: "Sam Tech", role: "TECH", active: true },
    shop: { name: "Fixit", deletionRequestedAt: null },
  };

  it("swaps a valid code for a token, once, and records it", async () => {
    handlers["desktopDevice.findUnique"] = (args) =>
      (args.where as { pairCodeHash: string }).pairCodeHash === sha256("ABCD2345") ? pending : null;
    handlers["desktopDevice.updateMany"] = () => ({ count: 1 });
    const response = await pair(req("/api/desktop/pair", { body: { code: "abcd-2345", deviceName: "Counter PC" }, token: null }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { data: { token: string; shop: { name: string } } };
    expect(isDesktopTokenShape(body.data.token)).toBe(true);
    expect(body.data.shop.name).toBe("Fixit");

    const update = callsTo("desktopDevice.updateMany")[0].args;
    // Conditional on the code still being unused: two racing PCs cannot both win.
    expect(update.where).toMatchObject({ id: "pc_1", shopId: SHOP, pairCodeHash: sha256("ABCD2345"), tokenHash: null });
    expect((update.data as Record<string, unknown>).tokenHash).toBe(sha256(body.data.token));
    expect((update.data as Record<string, unknown>).pairCodeHash).toBeNull();
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: "desktop.paired", shopId: SHOP }));
  });

  it("refuses expired, used and lost-race codes with the same answer", async () => {
    for (const row of [
      { ...pending, pairExpiresAt: new Date(Date.now() - 1000) },
      { ...pending, tokenHash: "x" },
      { ...pending, user: { ...pending.user, active: false } },
    ]) {
      resetDb();
      handlers["desktopDevice.findUnique"] = () => row;
      const response = await pair(req("/api/desktop/pair", { body: { code: "ABCD2345" }, token: null }));
      expect(response.status).toBe(400);
      expect(callsTo("desktopDevice.updateMany")).toEqual([]);
    }
    resetDb();
    handlers["desktopDevice.findUnique"] = () => pending;
    handlers["desktopDevice.updateMany"] = () => ({ count: 0 });
    expect((await pair(req("/api/desktop/pair", { body: { code: "ABCD2345" }, token: null }))).status).toBe(400);
  });
});

describe("token authentication", () => {
  it("rejects a missing, malformed or unknown token without a lookup for the malformed ones", async () => {
    expect((await me(req("/api/desktop/me", { token: null }), undefined)).status).toBe(401);
    expect((await me(req("/api/desktop/me", { token: "rfk_nope" }), undefined)).status).toBe(401);
    expect(calls).toEqual([]);
    handlers["desktopDevice.findUnique"] = () => null;
    expect((await me(req("/api/desktop/me"), undefined)).status).toBe(401);
  });

  it("rejects a revoked PC and a deactivated person", async () => {
    signedIn({ revokedAt: NOW });
    expect((await me(req("/api/desktop/me"), undefined)).status).toBe(401);
    signedIn({ user: { active: false, role: "TECH", name: "Sam", shopId: SHOP } });
    expect((await me(req("/api/desktop/me"), undefined)).status).toBe(401);
  });

  it("answers who the PC is signed in as", async () => {
    signedIn();
    handlers["shop.findUnique"] = () => ({ name: "Fixit" });
    handlers["desktopDevice.findFirst"] = () => ({ name: "Counter PC" });
    const response = await me(req("/api/desktop/me"), undefined);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ data: { user: { name: "Sam Tech" }, shop: { name: "Fixit" } } });
    expect(callsTo("desktopDevice.findFirst")[0].args.where).toEqual({ id: "pc_1", shopId: SHOP });
  });
});

describe("POST /api/desktop/diagnostics", () => {
  beforeEach(() => {
    signedIn();
    handlers["deviceDiagnostic.create"] = () => ({ id: "dx_1" });
  });

  it("saves a report on the token's shop, linked to a ticket found in that shop", async () => {
    handlers["ticket.findFirst"] = () => ({ id: "t_1", customerId: "c_1" });
    const response = await postDiagnostic(
      req("/api/desktop/diagnostics", {
        body: { ticketId: "t_1", readings, staffChecks: [{ id: "touch", label: "Touch", result: "pass", note: null }], shopId: OTHER_SHOP },
      }),
      undefined,
    );
    expect(response.status).toBe(201);
    expect(callsTo("ticket.findFirst")[0].args.where).toEqual({ id: "t_1", shopId: SHOP });
    const data = callsTo("deviceDiagnostic.create")[0].args.data as Record<string, unknown>;
    expect(data).toMatchObject({
      shopId: SHOP,
      ticketId: "t_1",
      customerId: "c_1",
      createdById: "user_1",
      desktopDeviceId: "pc_1",
      platform: "ios",
      imei: "356789012345678",
      batteryHealthPct: 84,
    });
    const body = (await response.json()) as { data: { reportPath: string } };
    expect(body.data.reportPath).toBe("/print/diagnostics/dx_1");
  });

  it("evaluates the readings itself and ignores any verdicts the client sends", async () => {
    const fake = [{ id: "battery.health", group: "battery", label: "Battery health", status: "pass", value: "100%", detail: "fine" }];
    await postDiagnostic(req("/api/desktop/diagnostics", { body: { readings, checks: fake, passCount: 99 } }), undefined);
    const data = callsTo("deviceDiagnostic.create")[0].args.data as { checks: { id: string; status: string }[]; passCount: number };
    expect(data.checks.find((c) => c.id === "battery.health")?.status).toBe("warn");
    expect(data.passCount).not.toBe(99);
  });

  it("404s a ticket from another shop and writes nothing", async () => {
    handlers["ticket.findFirst"] = () => null;
    const response = await postDiagnostic(req("/api/desktop/diagnostics", { body: { ticketId: "t_other", readings } }), undefined);
    expect(response.status).toBe(404);
    expect(callsTo("deviceDiagnostic.create")).toEqual([]);
  });

  it("refuses malformed readings", async () => {
    const response = await postDiagnostic(
      req("/api/desktop/diagnostics", { body: { readings: { ...readings, battery: { ...readings.battery, levelPct: 900 } } } }),
      undefined,
    );
    expect(response.status).toBe(400);
    expect(callsTo("deviceDiagnostic.create")).toEqual([]);
  });

  it("refuses without a valid token", async () => {
    resetDb();
    const response = await postDiagnostic(req("/api/desktop/diagnostics", { body: { readings }, token: null }), undefined);
    expect(response.status).toBe(401);
  });
});

describe("/api/desktop/tickets", () => {
  beforeEach(() => signedIn());

  it("searches only the token's shop, by number or by name", async () => {
    handlers["ticket.findMany"] = () => [];
    await searchTicketsRoute(req("/api/desktop/tickets?q=%231042"), undefined);
    await searchTicketsRoute(req("/api/desktop/tickets?q=maria"), undefined);
    const [byNumber, byName] = callsTo("ticket.findMany");
    expect((byNumber.args.where as { shopId: string }).shopId).toBe(SHOP);
    expect(JSON.stringify(byNumber.args.where)).toContain('"number":1042');
    expect((byName.args.where as { shopId: string }).shopId).toBe(SHOP);
  });

  it("starts a new repair for a new customer, all in the token's shop", async () => {
    handlers["customer.create"] = () => ({ id: "c_new" });
    handlers["asset.create"] = () => ({ id: "a_new" });
    handlers["shop.findUnique"] = () => ({ settings: null });
    handlers["ticket.create"] = (args) => ({
      id: "t_new",
      number: (args.data as { number: number }).number,
      subject: "Health check",
      status: "New",
      updatedAt: NOW,
      customer: { firstName: "Maria", lastName: "Lopez", businessName: null },
      asset: { make: "Apple", model: "iPhone 13", type: "Phone" },
    });
    const response = await createTicketRoute(
      req("/api/desktop/tickets", {
        body: { customer: { firstName: "Maria", lastName: "Lopez", phone: "555 0100" }, subject: "Health check", device: { make: "Apple", model: "iPhone 13" } },
      }),
      undefined,
    );
    expect(response.status).toBe(201);
    expect((callsTo("customer.create")[0].args.data as { shopId: string }).shopId).toBe(SHOP);
    expect((callsTo("asset.create")[0].args.data as { shopId: string; customerId: string })).toMatchObject({ shopId: SHOP, customerId: "c_new" });
    expect(callsTo("ticket.create")[0].args.data).toMatchObject({ shopId: SHOP, customerId: "c_new", assetId: "a_new", number: 1042, source: "staff" });
  });

  it("reads one repair by id for diagnostics opened from its page, only in the token's shop", async () => {
    handlers["ticket.findFirst"] = (args) =>
      (args.where as { shopId: string }).shopId === SHOP && (args.where as { id: string }).id === "t_1042"
        ? {
            id: "t_1042",
            number: 1042,
            subject: "Battery swap",
            status: "In Progress",
            updatedAt: NOW,
            customer: { firstName: "Maria", lastName: "Lopez", businessName: null },
            asset: { make: "Apple", model: "iPhone 13", type: "Phone" },
          }
        : null;
    const found = await searchTicketsRoute(req("/api/desktop/tickets?id=t_1042"), undefined);
    expect(found.status).toBe(200);
    expect((await found.json()).data).toMatchObject({ id: "t_1042", number: 1042, customerName: "Maria Lopez", device: "Apple iPhone 13" });
    expect(callsTo("ticket.findFirst")[0].args.where).toEqual({ id: "t_1042", shopId: SHOP });

    expect((await searchTicketsRoute(req("/api/desktop/tickets?id=t_other"), undefined)).status).toBe(404);
    const bad = await searchTicketsRoute(req("/api/desktop/tickets?id=..%2Fx"), undefined);
    expect(bad.status).toBe(400);
    expect(callsTo("ticket.findFirst")).toHaveLength(2);
  });

  it("refuses an existing customer from another shop", async () => {
    handlers["customer.findFirst"] = () => null;
    const response = await createTicketRoute(req("/api/desktop/tickets", { body: { customerId: "c_other", subject: "x" } }), undefined);
    expect(response.status).toBe(404);
    expect(callsTo("customer.findFirst")[0].args.where).toEqual({ id: "c_other", shopId: SHOP });
    expect(callsTo("ticket.create")).toEqual([]);
  });
});

describe("tenancy of the read side", () => {
  it("scopes every diagnostics read by shop (and the portal by customer too)", async () => {
    handlers["deviceDiagnostic.findMany"] = () => [];
    handlers["deviceDiagnostic.findFirst"] = () => null;
    await listTicketDiagnostics(SHOP, "t_1");
    await loadDiagnostic(SHOP, "dx_1");
    await loadPortalDiagnostics({ shopId: SHOP, customerId: "c_1" }, "t_1");
    const [list, portal] = callsTo("deviceDiagnostic.findMany");
    expect(list.args.where).toEqual({ shopId: SHOP, ticketId: "t_1" });
    expect(callsTo("deviceDiagnostic.findFirst")[0].args.where).toEqual({ id: "dx_1", shopId: SHOP });
    expect(portal.args.where).toEqual({ shopId: SHOP, customerId: "c_1", ticketId: "t_1" });
    // Staff notes and raw readings never reach the portal query.
    const select = portal.args.select as Record<string, unknown>;
    expect(select.notes).toBeUndefined();
    expect(select.readings).toBeUndefined();
  });

  it("lets a technician revoke only their own PC, and an owner any PC of the shop", async () => {
    handlers["desktopDevice.updateMany"] = () => ({ count: 1 });
    await revokeDesktopDevice({ shopId: SHOP, userId: "user_1", role: "TECH" }, "pc_9", NOW);
    await revokeDesktopDevice({ shopId: SHOP, userId: "owner_1", role: "OWNER" }, "pc_9", NOW);
    const [tech, owner] = callsTo("desktopDevice.updateMany");
    expect(tech.args.where).toEqual({ id: "pc_9", shopId: SHOP, revokedAt: null, userId: "user_1" });
    expect(owner.args.where).toEqual({ id: "pc_9", shopId: SHOP, revokedAt: null });
    expect((tech.args.data as Record<string, unknown>).tokenHash).toBeNull();
  });
});
