import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { emailAddress, phoneDigits } from "./inbound";

/**
 * Which shop is this message for?
 *
 * THE TENANT NEVER COMES OFF THE WIRE. A provider posts an envelope, and the
 * only thing in it we are willing to trust for tenancy is the address the
 * message was sent TO — because that address is one the shop themselves
 * configured, and we look it up rather than believe it.
 *
 * EMAIL   `Shop.settings.inboundEmail`, set by the owner in Settings →
 *         Messaging → Inbound. Matched against every recipient on the message.
 * SMS     every shop shares one number, so it is matched by who has been
 *         texting this phone: see resolveShopBySms.
 *
 * SINGLE-SHOP FALLBACK. When the deployment holds exactly one shop, an
 * unmatched message goes to it. That is not laziness: a single-tenant install
 * is the common case, "which shop" has one possible answer, and requiring the
 * owner to configure an address before their first reply can land would mean
 * losing it. The fallback disappears the moment a second shop exists, because
 * from then on guessing would mean putting one customer's message in another
 * shop's ticket list.
 */

/** Reads `settings.inboundEmail`, tolerating every shape the column can hold. */
export function readInboundEmail(settings: unknown): string {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return "";
  const value = (settings as Record<string, unknown>).inboundEmail;
  return typeof value === "string" ? value.trim() : "";
}

export type ShopResolution =
  | { ok: true; shopId: string; matched: "configured" | "single-shop" | "last-texted" | "only-customer" }
  | { ok: false; reason: string };

/**
 * Shops are loaded and filtered in memory rather than queried.
 *
 * `settings` is a JSON blob with no index on `inboundEmail`, and the row count
 * here is "how many businesses use this install" — tens, not millions. A
 * generated column and an index would be the right answer at a scale this
 * product is not at, and would have to be maintained by every writer of that
 * blob.
 */
export async function resolveShopByEmail(
  recipients: string[],
): Promise<ShopResolution> {
  const wanted = new Set(
    recipients.map((value) => emailAddress(value)).filter(Boolean),
  );

  const shops = await db.shop.findMany({
    select: { id: true, settings: true },
    orderBy: { createdAt: "asc" },
  });

  if (shops.length === 0) return { ok: false, reason: "no shops" };

  for (const shop of shops) {
    const configured = readInboundEmail(shop.settings).toLowerCase();
    if (configured && wanted.has(configured)) {
      return { ok: true, shopId: shop.id, matched: "configured" };
    }
  }

  if (shops.length === 1) {
    return { ok: true, shopId: shops[0].id, matched: "single-shop" };
  }

  return {
    ok: false,
    reason:
      "no shop has that address as its inbound email (Settings → Messaging → Inbound)",
  };
}

/**
 * Which shop a text is for.
 *
 * Every shop on this server texts from the same number, so the number it was
 * sent TO says nothing. What does say something is who has been talking to
 * this phone:
 *
 *   1. the shop that most recently texted it (a text that really went out);
 *   2. if no shop has, the one shop with this phone on a customer;
 *   3. otherwise nobody: the caller hands it to the platform operator rather
 *      than guess, because a wrong guess shows one shop's customer to another.
 */
export async function resolveShopBySms(from: string): Promise<ShopResolution> {
  const shops = await db.shop.findMany({
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: 2,
  });
  if (shops.length === 0) return { ok: false, reason: "no shops" };
  if (shops.length === 1) return { ok: true, shopId: shops[0].id, matched: "single-shop" };

  const digits = phoneDigits(from);
  if (digits.length < 7) return { ok: false, reason: "The sender's number is hidden or too short to match." };

  const [last] = await db.$queryRaw<{ shopId: string }[]>(Prisma.sql`
    SELECT "shopId" FROM "CommunicationLog"
    WHERE "type" = 'SMS' AND "direction" = 'OUT' AND "status" = 'sent'
      AND right(regexp_replace("to", '\\D', '', 'g'), 10) = ${digits}
    ORDER BY "createdAt" DESC
    LIMIT 1
  `);
  if (last) return { ok: true, shopId: last.shopId, matched: "last-texted" };

  const owners = await db.$queryRaw<{ shopId: string }[]>(Prisma.sql`
    SELECT DISTINCT "shopId" FROM "Customer"
    WHERE right(regexp_replace(COALESCE("mobile", ''), '\\D', '', 'g'), 10) = ${digits}
       OR right(regexp_replace(COALESCE("phone", ''), '\\D', '', 'g'), 10) = ${digits}
    LIMIT 2
  `);
  if (owners.length === 1) return { ok: true, shopId: owners[0].shopId, matched: "only-customer" };

  return {
    ok: false,
    reason: owners.length === 0
      ? "No shop has texted this number or has it on a customer."
      : "More than one shop has this customer and none has texted them.",
  };
}
