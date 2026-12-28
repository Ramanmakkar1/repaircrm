/**
 * A save pressed with no connection waits, and is sent once when it returns.
 *
 * Without this the request fails at once, the error screen replaces the page,
 * and a half-filled check-in is gone. Held, the button simply stays busy, what
 * was typed stays on the screen, and components/shell/offline-bar.tsx says why.
 *
 * ONLY A REQUEST THAT WAS NEVER SENT IS HELD. One that was cut off on its way
 * may already have reached the server, and sending it again could take the same
 * payment twice, so it fails as before. That is why this is not Next's
 * `experimental.useOffline`, which retries both.
 */
type Fetch = typeof fetch;
type Connection = { online: () => boolean; whenOnline: () => Promise<void> };

const isSave = (init?: RequestInit): boolean => Boolean(init?.headers && new Headers(init.headers).has("next-action"));

export function holdingFetch(send: Fetch, connection: Connection): Fetch {
  return async (input, init) => {
    if (isSave(init)) while (!connection.online()) await connection.whenOnline();
    return send(input, init);
  };
}

/** Puts it in place for this page; returns the way to take it off again. */
export function holdSavesWhileOffline(): () => void {
  const before = window.fetch;
  const holding = holdingFetch(before.bind(window), {
    online: () => navigator.onLine,
    whenOnline: () => new Promise((resolve) => window.addEventListener("online", () => resolve(), { once: true })),
  });
  window.fetch = holding;
  return () => {
    if (window.fetch === holding) window.fetch = before;
  };
}
