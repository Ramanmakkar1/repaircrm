import { CompactEncrypt, compactDecrypt } from "jose";

import { CREDENTIAL_KEYS, type SupplierCredentials } from "./types";

/**
 * Supplier credentials at rest.
 *
 * A supplier API key can place orders on the shop's trade account, so it is
 * never stored in the clear: it is sealed as a compact JWE (dir + A256GCM, the
 * same construction as lib/google/native-handoff.ts) with a key derived from
 * SUPPLIER_CREDENTIALS_KEY, or AUTH_SECRET when that is not set. Derived with
 * its own label, so the bytes are never the ones that sign sessions.
 *
 * Rotating the secret makes stored credentials unreadable; `openCredentials`
 * then returns null and the screen asks for them again, rather than failing.
 */

const LABEL = "repairs-helper/supplier-credentials/v1";
const PREFIX = "v1.";

async function credentialKey(): Promise<Uint8Array> {
  const secret =
    process.env.SUPPLIER_CREDENTIALS_KEY?.trim() || process.env.AUTH_SECRET?.trim();
  if (!secret) throw new Error("AUTH_SECRET is not set.");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${LABEL}\0${secret}`),
  );
  return new Uint8Array(digest);
}

/** Only the known keys, trimmed; blanks dropped. */
export function cleanCredentials(input: Record<string, unknown>): SupplierCredentials {
  const out: SupplierCredentials = {};
  for (const key of CREDENTIAL_KEYS) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) out[key] = value.trim().slice(0, 2000);
  }
  return out;
}

export async function sealCredentials(credentials: SupplierCredentials): Promise<string | null> {
  const clean = cleanCredentials(credentials);
  if (Object.keys(clean).length === 0) return null;
  const jwe = await new CompactEncrypt(new TextEncoder().encode(JSON.stringify(clean)))
    .setProtectedHeader({ alg: "dir", enc: "A256GCM", cty: "supplier-credentials" })
    .encrypt(await credentialKey());
  return `${PREFIX}${jwe}`;
}

export async function openCredentials(sealed: string | null | undefined): Promise<SupplierCredentials | null> {
  if (!sealed) return {};
  if (!sealed.startsWith(PREFIX)) return null;
  try {
    const { plaintext } = await compactDecrypt(sealed.slice(PREFIX.length), await credentialKey());
    return cleanCredentials(JSON.parse(new TextDecoder().decode(plaintext)) as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Which secrets are present: the only thing about them a screen may know. */
export function credentialFlags(credentials: SupplierCredentials | null): Record<(typeof CREDENTIAL_KEYS)[number], boolean> {
  const flags = {} as Record<(typeof CREDENTIAL_KEYS)[number], boolean>;
  for (const key of CREDENTIAL_KEYS) flags[key] = Boolean(credentials?.[key]);
  return flags;
}
