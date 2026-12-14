import { pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import { appSite, localPage } from "../src/main/sender";
import * as valid from "../src/main/validate";

describe("who may call the main process", () => {
  it("accepts only the app's own page files", () => {
    const file =
      process.platform === "win32"
        ? "C:\\Program Files\\Repairs helper\\resources\\app.asar\\dist\\renderer\\settings.html"
        : "/opt/rh/resources/app.asar/dist/renderer/settings.html";
    const from = localPage(file);
    const href = pathToFileURL(file).href;
    expect(from(href)).toBe(true);
    expect(from(`${href}?kind=receipt#x`)).toBe(true);
    expect(from(href.replace("settings.html", "toolbar.html"))).toBe(false);
    expect(from("https://repairshelper.com/resources/app.asar/dist/renderer/settings.html")).toBe(false);
    expect(from("not a url")).toBe(false);
  });

  it("accepts the shop's own site for the web bridge, and nothing else", () => {
    const from = appSite(() => "https://repairshelper.com");
    expect(from("https://repairshelper.com/pos")).toBe(true);
    expect(from("https://checkout.stripe.com/c/pay")).toBe(false);
    expect(from("https://repairshelper.com.evil.example/")).toBe(false);
    expect(from("file:///C:/x.html")).toBe(false);
  });
});

describe("arguments from screens", () => {
  it("checks phones, repairs, printers and toolbar actions", () => {
    expect(valid.platform("ios")).toBe("ios");
    expect(valid.platform("windows")).toBeNull();
    expect(valid.deviceId("00008110-001A2B3C4D5E801E")).toBe("00008110-001A2B3C4D5E801E");
    expect(valid.deviceId("192.168.1.20:5555")).toBe("192.168.1.20:5555");
    expect(valid.deviceId("a; rm -rf /")).toBeNull();
    expect(valid.deviceId("-s evil")).toBeNull();
    expect(valid.ticketId("cm123_abc-9")).toBe("cm123_abc-9");
    expect(valid.ticketId("../etc")).toBeNull();
    expect(valid.printKind("receipt")).toBe("receipt");
    expect(valid.printKind("raw")).toBeNull();
    expect(valid.navAction("back")).toBe("back");
    expect(valid.navAction("eval")).toBeNull();
    expect(valid.openTarget("pos")).toBe("pos");
    expect(valid.openTarget("file:///x")).toBeNull();
    expect(valid.pairCode("ABCD-2345")).toBe("ABCD-2345");
    expect(valid.pairCode("ABCD<2345>")).toBeNull();
    expect(valid.query(undefined)).toBe("");
    expect(valid.query("x".repeat(500))).toBeNull();
  });

  it("only takes https server addresses (http for localhost)", () => {
    expect(valid.serverUrl("https://shop.example/some/path")).toBe("https://shop.example");
    expect(valid.serverUrl("http://localhost:3020")).toBe("http://localhost:3020");
    expect(valid.serverUrl("http://shop.example")).toBeNull();
    expect(valid.serverUrl("https://a:b@shop.example")).toBeNull();
    expect(valid.serverUrl("javascript:alert(1)")).toBeNull();
  });

  it("cleans a new repair, or refuses it", () => {
    expect(
      valid.newTicketInput({ customer: { firstName: " Maria ", lastName: "Lopez", phone: "" }, subject: " Screen ", device: { make: "Apple", model: "iPhone 13" } }),
    ).toEqual({
      customerId: null,
      customer: { firstName: "Maria", lastName: "Lopez", phone: null, email: null },
      subject: "Screen",
      device: { make: "Apple", model: "iPhone 13", serial: null },
    });
    expect(valid.newTicketInput({ customerId: "c_1", subject: "x" })).toMatchObject({ customerId: "c_1", customer: null });
    expect(valid.newTicketInput({ subject: "No customer" })).toBeNull();
    expect(valid.newTicketInput({ customerId: "c_1", subject: "" })).toBeNull();
    expect(valid.newTicketInput({ customerId: "c 1", subject: "x" })).toBeNull();
    expect(valid.newTicketInput({ customer: { firstName: "A\u0000" }, subject: "x" })).toBeNull();
    expect(valid.newTicketInput({ customerId: "c_1", subject: "x".repeat(201) })).toBeNull();
    expect(valid.newTicketInput("nope")).toBeNull();
  });

  it("cleans a report upload, or refuses it", () => {
    const base = {
      ticketId: "t_1",
      customerId: null,
      readings: { platform: "ios", identity: { model: "iPhone 13" } },
      staffChecks: [{ id: "touch", label: "Touch screen", result: "pass", note: "" }],
      notes: "Line one\nLine two",
    };
    expect(valid.uploadInput(base)).toMatchObject({ ticketId: "t_1", staffChecks: [{ id: "touch", result: "pass", note: null }], notes: "Line one\nLine two" });
    expect(valid.uploadInput({ ...base, ticketId: "../x" })).toBeNull();
    expect(valid.uploadInput({ ...base, readings: { platform: "symbian", identity: {} } })).toBeNull();
    expect(valid.uploadInput({ ...base, staffChecks: [{ id: "touch", label: "Touch", result: "maybe" }] })).toBeNull();
    expect(valid.uploadInput({ ...base, staffChecks: Array.from({ length: 41 }, () => base.staffChecks[0]) })).toBeNull();
    expect(valid.uploadInput({ ...base, notes: "x".repeat(2001) })).toBeNull();
    expect(valid.uploadInput({ ...base, readings: { ...base.readings, blob: "x".repeat(300_000) } })).toBeNull();
    const cyclic: Record<string, unknown> = { ...base };
    cyclic.self = cyclic;
    expect(valid.uploadInput(cyclic)).toBeNull();
  });
});
