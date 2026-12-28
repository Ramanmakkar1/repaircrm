import { db } from "@/lib/db";

import { emailDriverName, smsDriverName } from "./config";

/**
 * SINCE WHEN has this server really been sending, per channel?
 *
 * Campaigns and review requests are written for a moment. While email is off
 * their moments pass, and switching it on must not send them all at once. So
 * every pass of the jobs notes, in the shop's settings, when it first found a
 * channel on (and forgets it when it finds the channel off), and nothing that
 * fell due before then is ever sent. A shop with no note yet counts as just
 * switched on, so the promise holds even if no job ran while it was off.
 */
const KEY = "messagingOnSince";

export type OnSince = { EMAIL: Date | null; SMS: Date | null };

export async function messagingOnSince(shopId: string, now = new Date()): Promise<OnSince> {
  const shop = await db.shop.findUnique({ where: { id: shopId }, select: { settings: true } });
  const settings = shop?.settings;
  const stored =
    settings && typeof settings === "object" && !Array.isArray(settings)
      ? ((settings as Record<string, unknown>)[KEY] as Record<string, unknown> | undefined)
      : undefined;

  const since = (channel: "EMAIL" | "SMS", on: boolean): Date | null => {
    if (!on) return null;
    const at = typeof stored?.[channel] === "string" ? new Date(stored[channel] as string) : null;
    return at && !Number.isNaN(at.getTime()) ? at : now;
  };
  const next: OnSince = { EMAIL: since("EMAIL", emailDriverName() !== "log"), SMS: since("SMS", smsDriverName() !== "log") };

  const note = JSON.stringify({ EMAIL: next.EMAIL?.toISOString() ?? null, SMS: next.SMS?.toISOString() ?? null });
  const before = JSON.stringify({ EMAIL: stored?.EMAIL ?? null, SMS: stored?.SMS ?? null });
  if (shop && (note !== before || !stored)) {
    // One key set in place: the rest of the shared settings are not rewritten.
    await db.$executeRaw`
      UPDATE "Shop" SET "settings" = (CASE WHEN jsonb_typeof("settings") = 'object' THEN "settings" ELSE '{}'::jsonb END) || jsonb_build_object(${KEY}::text, ${note}::jsonb)
      WHERE "id" = ${shopId}`;
  }
  return next;
}
