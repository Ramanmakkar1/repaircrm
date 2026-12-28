import { describe, expect, it, vi } from "vitest";

/** With no AI provider the assistant names phrases that work, and every one of them really does. */

vi.mock("@/lib/db", async () => {
  const { fakeClient } = await import("./helpers/db-mock");
  return { db: fakeClient, prisma: fakeClient, default: fakeClient };
});
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn(async () => ({ shopId: "shop_1", userId: "user_1", role: "OWNER" })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));
vi.mock("@/lib/ai/quota", () => ({ consumeAiQuota: async () => ({ ok: true }) }));

const { handlers } = await import("./helpers/db-mock");
const { runAssistantAction } = await import("@/app/(app)/assistant/actions");
const { quickCommand } = await import("@/lib/ai/quick-commands");

describe("the assistant without an AI provider", () => {
  it("explains itself with working examples and no server settings", async () => {
    vi.stubEnv("AI_DRIVER", "off");
    vi.stubEnv("TYPESAFE_API_KEY", "");
    handlers["shop.findUnique"] = () => ({ settings: {} });
    handlers["user.findMany"] = () => [];
    handlers["ticket.findMany"] = () => [];
    const outcome = await runAssistantAction("write me a poem about the sea");
    expect(outcome).toMatchObject({ kind: "info" });
    const message = (outcome as { message: string }).message;
    expect(message).not.toMatch(/AI_|API key|configured/);
    const examples = [...message.matchAll(/‘([^’]+)’/g)].map((match) => match[1]);
    expect(examples.length).toBeGreaterThan(5);
    for (const example of examples) expect(quickCommand(example, { statuses: ["Ready for Pickup"] }), example).not.toBeNull();
    vi.unstubAllEnvs();
  });
});
