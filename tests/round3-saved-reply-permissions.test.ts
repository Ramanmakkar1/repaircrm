import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callsTo, handlers, resetDb } from "./helpers/db-mock";

/**
 * QA round 3: any role could create a saved reply from the repair page.
 *
 * Settings > Saved replies lets the owner and front desk manage the list; the
 * repair page's "Manage" dialog called createCannedResponseAction, which only
 * asked for a signed-in user. These hold the server rule (both write paths),
 * the UI half (no "Manage" for a technician), and that USING a reply is not
 * gated: the picker is there for everyone who can message a customer.
 */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/tickets/t1",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/ai/draft-reply", () => ({ DraftReplyControls: () => null }));

const auth = vi.hoisted(() => ({
  session: { userId: "user_1", shopId: "shop_1", role: "OWNER", name: "Dana", email: "dana@example.com", pv: 0 },
}));
vi.mock("@/lib/auth", () => ({
  requireUser: async () => auth.session,
  requireRole: async () => auth.session,
}));

const { canManageSavedReplies, SAVED_REPLIES_REFUSED } = await import("@/lib/saved-replies-access");
const { createCannedResponseAction, deleteCannedResponseAction } = await import("@/app/(app)/tickets/actions");
const { saveCannedResponseAction } = await import("@/app/(app)/settings/actions");
const { UpdateComposer } = await import("@/components/tickets/update-composer");

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  resetDb();
  handlers["cannedResponse.findFirst"] = () => null;
  handlers["cannedResponse.create"] = () => ({ id: "cr_new" });
  handlers["cannedResponse.deleteMany"] = () => ({ count: 1 });
});

describe("who manages saved replies: one rule for Settings and the repair page", () => {
  it("is the owner and front desk, never a technician", () => {
    expect(canManageSavedReplies("OWNER")).toBe(true);
    expect(canManageSavedReplies("FRONT_DESK")).toBe(true);
    expect(canManageSavedReplies("TECH")).toBe(false);
    expect(canManageSavedReplies(null)).toBe(false);
    expect(canManageSavedReplies("")).toBe(false);
  });

  it("refuses a technician who saves a reply from the repair page, and writes nothing", async () => {
    auth.session.role = "TECH";
    const result = await createCannedResponseAction({}, form({ title: "Ready", body: "It is ready." }));
    expect(result).toEqual({ error: SAVED_REPLIES_REFUSED });
    expect(callsTo("cannedResponse.create")).toHaveLength(0);
    expect(callsTo("cannedResponse.findFirst")).toHaveLength(0);
  });

  it("refuses a technician who deletes a reply from the repair page", async () => {
    auth.session.role = "TECH";
    expect(await deleteCannedResponseAction("cr_1")).toEqual({ error: SAVED_REPLIES_REFUSED });
    expect(callsTo("cannedResponse.deleteMany")).toHaveLength(0);
  });

  it("refuses a technician in Settings with the same words", async () => {
    auth.session.role = "TECH";
    const result = await saveCannedResponseAction({ title: "Ready", body: "It is ready." });
    expect(result).toMatchObject({ error: SAVED_REPLIES_REFUSED });
    expect(callsTo("cannedResponse.create")).toHaveLength(0);
  });

  it.each(["OWNER", "FRONT_DESK"])("lets %s add and delete a reply from the repair page", async (role) => {
    auth.session.role = role;
    expect(await createCannedResponseAction({}, form({ title: "Ready", body: "It is ready." }))).toEqual({ ok: true });
    expect(callsTo("cannedResponse.create")[0]?.args.data).toEqual({ shopId: "shop_1", title: "Ready", body: "It is ready." });
    expect(await deleteCannedResponseAction("cr_1")).toEqual({ ok: true });
    expect(callsTo("cannedResponse.deleteMany")[0]?.args.where).toEqual({ id: "cr_1", shopId: "shop_1" });
  });
});

describe("the repair page composer", () => {
  const props = {
    ticketId: "t1",
    currentStatus: "In Progress",
    statuses: ["New", "In Progress", "Ready for Pickup", "Resolved"],
    cannedResponses: [{ id: "cr_1", title: "Ready for pickup", body: "Your device is ready." }],
    customerEmail: "owen@example.com",
  };
  const render = (over: Record<string, unknown> = {}) =>
    renderToStaticMarkup(React.createElement(UpdateComposer, { ...props, ...over }));

  it("hides Manage unless the role may manage replies (the default is hidden)", () => {
    expect(render()).not.toContain(">Manage<");
    expect(render({ canManageReplies: false, easy: true })).not.toContain(">Manage<");
    expect(render({ canManageReplies: true })).toContain("Manage");
  });

  it("still offers the saved-reply picker to someone who cannot manage the list", () => {
    const out = render({ canManageReplies: false });
    expect(out).toContain("Saved reply");
    expect(out).toContain("Choose a saved reply");
    expect(out).not.toMatch(/<button[^>]*id="[^"]*"[^>]*disabled/);
  });
});
