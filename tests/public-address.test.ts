import { afterEach, describe, expect, it, vi } from "vitest";

const dns = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("node:dns/promises", () => ({ ...dns, default: dns }));
import { isPublicIp, refuseUnlessPublic } from "@/lib/public-address";

afterEach(() => vi.unstubAllEnvs());

describe("which addresses the server may call for a shop", () => {
  it.each(["8.8.8.8", "104.21.0.84", "172.15.0.1", "2606:4700::6810:54"])("%s is public", (ip) => expect(isPublicIp(ip)).toBe(true));
  it.each([
    "127.0.0.1", "10.0.0.5", "172.16.0.1", "192.168.1.10", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1",
    "::1", "::", "fe80::1", "fd00::1", "::ffff:192.168.1.10", "::ffff:c0a8:10a", "2002:c0a8:010a::1", "not-an-ip",
  ])("%s is not", (ip) => expect(isPublicIp(ip)).toBe(false));

  it("refuses a public-looking name that leads to a private machine", async () => {
    vi.stubEnv("NODE_ENV", "production");
    dns.lookup.mockResolvedValue([{ address: "8.8.8.8" }, { address: "192.168.1.10" }]);
    expect(await refuseUnlessPublic("https://hooks.example.com/x")).toMatch(/private network/);
    dns.lookup.mockResolvedValue([{ address: "8.8.8.8" }]);
    expect(await refuseUnlessPublic("https://hooks.example.com/x")).toBeNull();
    expect(await refuseUnlessPublic("http://[::1]:5432/")).toMatch(/private network/);
    expect(await refuseUnlessPublic("http://2130706433/")).toMatch(/private network/);
  });

  it("leaves a developer's localhost receiver alone", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(await refuseUnlessPublic("http://localhost:4000/hook")).toBeNull();
  });
});
