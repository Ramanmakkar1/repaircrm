import { app, safeStorage } from "electron";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Where this PC remembers which Repairs helper it is connected to.
 *
 * The token is encrypted with Electron safeStorage (Windows DPAPI: only this
 * Windows user on this PC can decrypt it). If the OS cannot encrypt, the
 * token is kept in memory only and the PC must be connected again after a
 * restart, rather than writing a usable secret to disk in the clear.
 */

export const DEFAULT_SERVER_URL = "https://repairshelper.com";

type Stored = { serverUrl: string; token: string | null };

let memoryToken: string | null = null;

function file(): string {
  const dir = app.getPath("userData");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return join(dir, "connection.json");
}

export function normalizeServerUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function loadConnection(): Stored {
  const fallback: Stored = { serverUrl: process.env.RH_SERVER_URL || DEFAULT_SERVER_URL, token: memoryToken };
  try {
    const raw = JSON.parse(readFileSync(file(), "utf8")) as { serverUrl?: string; token?: string | null };
    const serverUrl = normalizeServerUrl(raw.serverUrl ?? "") ?? fallback.serverUrl;
    let token = memoryToken;
    if (raw.token && safeStorage.isEncryptionAvailable()) {
      token = safeStorage.decryptString(Buffer.from(raw.token, "base64"));
    }
    return { serverUrl, token };
  } catch {
    return fallback;
  }
}

export function saveConnection(serverUrl: string, token: string | null): void {
  memoryToken = token;
  const encrypted =
    token && safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(token).toString("base64") : null;
  writeFileSync(file(), JSON.stringify({ serverUrl, token: encrypted }, null, 2), "utf8");
}
