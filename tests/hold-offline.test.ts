import { describe, expect, it, vi } from "vitest";
import { holdingFetch } from "@/lib/hold-offline";

const save = { method: "POST", headers: { "next-action": "abc" }, body: "typed" };

function setup(online: boolean) {
  const state = { online, back: [] as (() => void)[] };
  const send = vi.fn(async () => new Response("ok"));
  const go = holdingFetch(send as unknown as typeof fetch, {
    online: () => state.online,
    whenOnline: () => new Promise<void>((resolve) => state.back.push(resolve)),
  });
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  const signal = async (now: boolean) => { state.online = now; state.back.splice(0).forEach((resolve) => resolve()); await tick(); };
  return { go, send, signal, tick };
}

describe("a save with no connection", () => {
  it("waits, then is sent exactly once as it was", async () => {
    const { go, send, signal, tick } = setup(false);
    const result = go("/tickets/new", save);
    await tick();
    expect(send).not.toHaveBeenCalled();
    await signal(false); // a false alarm: still no connection
    expect(send).not.toHaveBeenCalled();
    await signal(true);
    await result;
    expect(send).toHaveBeenCalledExactlyOnceWith("/tickets/new", save);
  });

  it("never sends again one that was cut off on its way: it may have been saved", async () => {
    const { go, send } = setup(true);
    send.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(go("/pos", save)).rejects.toThrow("Failed to fetch");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("leaves reading alone", async () => {
    const { go, send } = setup(false);
    await go("/api/app-search");
    expect(send).toHaveBeenCalledTimes(1);
  });
});
