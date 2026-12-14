import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import {
  mintDesktopToken,
  mintPairCode,
  normalizePairCode,
  PAIR_CODE_TTL_MS,
  sha256,
} from "./token";

/**
 * Pairing the shop-counter PC app to a staff login.
 *
 *   1. A signed-in person opens Settings → PC app (/settings/desktop) and taps
 *      "Get a code". `createPairCode` stores sha256(code) on a new
 *      DesktopDevice row for THEIR shop and THEIR user, valid 10 minutes.
 *   2. They type the code into the PC app. The app calls POST
 *      /api/desktop/pair, which runs `redeemPairCode`: one conditional update
 *      swaps the code for sha256(new token), so a code works exactly once even
 *      if two PCs race it.
 *   3. The PC keeps the token and acts as that person (lib/desktop/auth.ts).
 *
 * The shop and user always come from the web session that made the code,
 * never from anything the PC sends. This works the same for password, Google
 * and two-step sign-in, because the PC never sees a password.
 */

const MAX_PENDING_PER_USER = 5;
const MAX_DEVICES_PER_SHOP = 50;

export type PairCodeResult =
  | { ok: true; code: string; expiresAt: Date }
  | { ok: false; error: string };

export async function createPairCode(
  session: { shopId: string; userId: string },
  now: Date = new Date(),
): Promise<PairCodeResult> {
  const { shopId, userId } = session;
  const [pending, total] = await Promise.all([
    db.desktopDevice.count({
      where: { shopId, userId, tokenHash: null, revokedAt: null, pairExpiresAt: { gt: now } },
    }),
    db.desktopDevice.count({ where: { shopId, revokedAt: null } }),
  ]);
  if (pending >= MAX_PENDING_PER_USER) {
    return { ok: false, error: "You already have several codes waiting. Use one, or wait 10 minutes." };
  }
  if (total >= MAX_DEVICES_PER_SHOP) {
    return { ok: false, error: "This shop has the most PCs it can connect. Disconnect one you no longer use." };
  }

  const minted = mintPairCode();
  const expiresAt = new Date(now.getTime() + PAIR_CODE_TTL_MS);
  await db.desktopDevice.create({
    data: {
      shopId,
      userId,
      name: "New PC",
      pairCodeHash: minted.codeHash,
      pairExpiresAt: expiresAt,
    },
    select: { id: true },
  });
  return { ok: true, code: minted.display, expiresAt };
}

export type RedeemResult =
  | {
      ok: true;
      token: string;
      device: { id: string; name: string };
      user: { name: string; role: string };
      shop: { name: string };
    }
  | { ok: false };

export async function redeemPairCode(
  input: { code: unknown; deviceName?: unknown; appVersion?: unknown },
  now: Date = new Date(),
): Promise<RedeemResult> {
  const code = normalizePairCode(input.code);
  if (!code) return { ok: false };
  const codeHash = sha256(code);

  const row = await db.desktopDevice.findUnique({
    where: { pairCodeHash: codeHash },
    select: {
      id: true,
      shopId: true,
      userId: true,
      pairExpiresAt: true,
      tokenHash: true,
      revokedAt: true,
      user: { select: { name: true, role: true, active: true } },
      shop: { select: { name: true, deletionRequestedAt: true } },
    },
  });
  if (
    !row ||
    row.tokenHash ||
    row.revokedAt ||
    !row.pairExpiresAt ||
    row.pairExpiresAt <= now ||
    !row.user.active ||
    row.shop.deletionRequestedAt
  ) {
    return { ok: false };
  }

  const name = typeof input.deviceName === "string" && input.deviceName.trim()
    ? input.deviceName.trim().slice(0, 60)
    : "Shop PC";
  const appVersion = typeof input.appVersion === "string" ? input.appVersion.trim().slice(0, 40) || null : null;
  const minted = mintDesktopToken();

  // Conditional on the code still being there: the second of two racing
  // redeems matches nothing and gets the same refusal as a wrong code.
  const swapped = await db.desktopDevice.updateMany({
    where: { id: row.id, shopId: row.shopId, pairCodeHash: codeHash, tokenHash: null },
    data: {
      name,
      appVersion,
      tokenHash: minted.tokenHash,
      tokenPrefix: minted.prefix,
      pairCodeHash: null,
      pairExpiresAt: null,
      pairedAt: now,
      lastUsedAt: now,
    },
  });
  if (swapped.count !== 1) return { ok: false };

  await audit({
    shopId: row.shopId,
    userId: row.userId,
    action: "desktop.paired",
    entity: "desktop",
    entityId: row.id,
    summary: `Connected the PC app on "${name}"`,
  });

  return {
    ok: true,
    token: minted.token,
    device: { id: row.id, name },
    user: { name: row.user.name, role: row.user.role },
    shop: { name: row.shop.name },
  };
}

/**
 * Switches a PC off. Owners may switch off any PC of the shop; everyone else
 * only their own. Returns false when there was nothing of theirs to revoke.
 */
export async function revokeDesktopDevice(
  session: { shopId: string; userId: string; role: string },
  deviceId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const result = await db.desktopDevice.updateMany({
    where: {
      id: deviceId,
      shopId: session.shopId,
      revokedAt: null,
      ...(session.role === "OWNER" ? {} : { userId: session.userId }),
    },
    data: { revokedAt: now, pairCodeHash: null, tokenHash: null },
  });
  if (result.count === 0) return false;
  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "desktop.revoked",
    entity: "desktop",
    entityId: deviceId,
    summary: "Disconnected a PC from the PC app",
  });
  return true;
}
