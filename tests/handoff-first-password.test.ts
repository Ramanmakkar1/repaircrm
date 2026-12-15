import { beforeEach, describe, expect, it, vi } from "vitest";

import { handlers, resetDb } from "./helpers/db-mock";

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
const deliverEmail = vi.hoisted(() => vi.fn(async (input: { html: string; text: string }) => input && "logged"));
vi.mock("@/lib/comms/drivers", async (orig) => ({ ...(await orig<Record<string, unknown>>()), deliverEmail }));

const { resolveResetToken, sendWelcomeEmail } = await import("@/lib/password-reset");

const TOKEN = "t".repeat(40);
const user = (over: Record<string, unknown>) => ({ id: "u1", email: "a@b.c", name: "Ana", shopId: "s1", active: true, mustChangePassword: false, lastLoginAt: new Date(), ...over });

beforeEach(() => resetDb());

describe("an invited colleague's link (QA hand-off 7)", () => {
  it("is their first password when they were invited and never signed in", async () => {
    handlers["passwordResetToken.findUnique"] = () => ({ id: "r1", usedAt: null, expiresAt: new Date(Date.now() + 60_000), user: user({ mustChangePassword: true, lastLoginAt: null }) });
    expect((await resolveResetToken(TOKEN))?.firstPassword).toBe(true);
  });

  it("is a new password for anyone who has signed in before", async () => {
    handlers["passwordResetToken.findUnique"] = () => ({ id: "r1", usedAt: null, expiresAt: new Date(Date.now() + 60_000), user: user({}) });
    expect((await resolveResetToken(TOKEN))?.firstPassword).toBe(false);
  });
});

describe("the welcome email (QA hand-off 7)", () => {
  it("opens Home (/counter), not the shop overview", async () => {
    await sendWelcomeEmail({ to: "a@b.c", name: "Ana" });
    const sent = deliverEmail.mock.calls[0]?.[0] as unknown as { html: string; text: string };
    expect(sent.html).toContain("/counter");
    expect(sent.html).not.toContain("/dashboard");
  });
});
