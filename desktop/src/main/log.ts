import { app } from "electron";
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * A small file log in the app's data folder (logs/main.log, rolled at 1 MB),
 * for support: "Help → Open log folder". Never logs tokens, codes or URLs
 * with a hand-off or verifier in them (callers pass `redact(url)`).
 */

const MAX_BYTES = 1024 * 1024;
let file: string | null = null;

function target(): string | null {
  if (file) return file;
  try {
    const dir = join(app.getPath("userData"), "logs");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    file = join(dir, "main.log");
    return file;
  } catch {
    return null;
  }
}

export function logDir(): string {
  return join(app.getPath("userData"), "logs");
}

function write(level: string, message: string): void {
  const line = `${new Date().toISOString()} ${level} ${message}\n`;
  if (!app.isPackaged) process.stdout.write(line);
  const path = target();
  if (!path) return;
  try {
    if (existsSync(path) && statSync(path).size > MAX_BYTES) renameSync(path, `${path}.1`);
    appendFileSync(path, line, "utf8");
  } catch {
    /* logging must never break the app */
  }
}

/** Drops the query string and hash: they can hold hand-offs, verifiers and search terms. */
export function redact(url: string): string {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}${u.search ? "?…" : ""}`;
  } catch {
    return "(not a URL)";
  }
}

export const log = {
  info: (message: string) => write("INFO", message),
  warn: (message: string) => write("WARN", message),
  error: (message: string, error?: unknown) =>
    write("ERROR", `${message}${error ? `: ${error instanceof Error ? error.stack ?? error.message : String(error)}` : ""}`),
};
