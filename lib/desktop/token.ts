import { createHash, randomBytes, randomInt } from "node:crypto";

/**
 * Secrets for the shop-counter PC app (desktop/).
 *
 * Two kinds, both stored only as sha256 — the same reasoning as lib/api-key.ts:
 * they are high-entropy random values, so a fast deterministic hash is safe and
 * lets the lookup be one indexed read.
 *
 *   PAIR CODE   8 characters from a 30-symbol alphabet with no look-alikes
 *               (no 0/O, 1/I/L, U). ~40 bits, typed by a person, lives 10
 *               minutes, works once, and the redeem endpoint is rate-limited.
 *   TOKEN       `rhd_` + 40 hex (160 bits). What the PC keeps (encrypted with
 *               the OS keychain via Electron safeStorage) and sends as
 *               `Authorization: Bearer rhd_…`.
 */

export const DESKTOP_TOKEN_PREFIX = "rhd_";
const TOKEN_PATTERN = /^rhd_[0-9a-f]{40}$/;
const PAIR_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // 30 symbols, no 0 O 1 I L U
export const PAIR_CODE_LENGTH = 8;
export const PAIR_CODE_TTL_MS = 10 * 60 * 1000;

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function mintDesktopToken(): { token: string; tokenHash: string; prefix: string } {
  const hex = randomBytes(20).toString("hex");
  const token = `${DESKTOP_TOKEN_PREFIX}${hex}`;
  return { token, tokenHash: sha256(token), prefix: hex.slice(0, 8) };
}

export function isDesktopTokenShape(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

export function mintPairCode(): { code: string; display: string; codeHash: string } {
  let code = "";
  for (let i = 0; i < PAIR_CODE_LENGTH; i++) code += PAIR_ALPHABET[randomInt(PAIR_ALPHABET.length)];
  return { code, display: `${code.slice(0, 4)}-${code.slice(4)}`, codeHash: sha256(code) };
}

/**
 * What a person typed -> the canonical code, or null. Forgiving about case,
 * spaces and dashes.
 */
export function normalizePairCode(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 40) return null;
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== PAIR_CODE_LENGTH) return null;
  for (const ch of code) if (!PAIR_ALPHABET.includes(ch)) return null;
  return code;
}
