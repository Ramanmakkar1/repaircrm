import { BrowserWindow, Notification, type WebContents } from "electron";
import { spawn } from "node:child_process";
import { join } from "node:path";

import { PRINT_KIND_LABEL, type PrintKind } from "../shared/settings";
import type { ActionResult, PrinterOption } from "../shared/shell-ipc";
import { drawerKickBytes, rawPrintCommand } from "./escpos";
import { log } from "./log";
import { securePreferences } from "./security";
import { getSettings } from "./settings-store";

/**
 * Counter printing.
 *
 * The web app already has the print pages (receipts, labels, repair tickets,
 * invoices…, under /print/*); the desktop app only decides WHERE they go. Each
 * kind of page has a printer in Settings. With one chosen, the page prints
 * silently to it at the printer's own paper size (80 mm roll, label stock,
 * Letter/A4); without one, the normal print dialog opens, as in a browser.
 *
 * A cash drawer on the receipt printer is opened with an ESC/POS pulse sent as
 * a raw job (escpos.ts), after a receipt or on demand.
 */

let printerCache: { at: number; list: PrinterOption[] } | null = null;

/** The printers Windows / CUPS knows, read through any live webContents. */
export async function listPrinters(contents: WebContents): Promise<PrinterOption[]> {
  if (printerCache && Date.now() - printerCache.at < 5_000) return printerCache.list;
  try {
    const raw = await contents.getPrintersAsync();
    const list = raw
      .map((p) => ({
        name: p.name,
        displayName: p.displayName || p.name,
        isDefault: (p as unknown as { isDefault?: boolean }).isDefault === true || (p.options as Record<string, string> | undefined)?.["printer-is-default"] === "true",
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
    printerCache = { at: Date.now(), list };
    return list;
  } catch (error) {
    log.error("listing printers failed", error);
    return [];
  }
}

async function printerExists(contents: WebContents, name: string): Promise<boolean> {
  printerCache = null;
  return (await listPrinters(contents)).some((p) => p.name === name);
}

/**
 * Prints a page. Silent to the chosen printer when there is one for `kind`
 * (at that printer's own paper size, with the page's own @page margins, which
 * the web app's print styles set per kind), otherwise through the dialog.
 */
export async function printContents(contents: WebContents, kind: PrintKind): Promise<ActionResult> {
  const printer = getSettings().printers[kind];
  if (printer && !(await printerExists(contents, printer))) {
    return { ok: false, error: `The ${PRINT_KIND_LABEL[kind].toLowerCase()} printer "${printer}" is not connected. Choose another in Settings.` };
  }
  return new Promise((resolve) => {
    contents.print(
      printer
        ? {
            silent: true,
            deviceName: printer,
            printBackground: true,
            // The roll / label stock / sheet loaded in that printer; the page's own @page margins apply.
            usePrinterDefaultPageSize: true,
          }
        : { silent: false, printBackground: true },
      (success, reason) => {
        if (success) resolve({ ok: true, message: printer ? `Sent to ${printer}.` : undefined });
        else if (reason === "Print job canceled" || reason === "cancelled") resolve({ ok: false, error: "Printing was cancelled." });
        else resolve({ ok: false, error: `Printing failed: ${reason || "the printer did not answer"}.` });
      },
    );
  });
}

/** Sends a receipt after a sale, and opens the drawer when Settings say so. */
export async function printReceiptAndKick(contents: WebContents): Promise<ActionResult> {
  const result = await printContents(contents, "receipt");
  const { drawer } = getSettings();
  if (result.ok && drawer.enabled && drawer.afterReceipt) {
    const kicked = await openCashDrawer(contents);
    if (!kicked.ok) log.warn(`drawer after receipt: ${kicked.error}`);
  }
  return result;
}

/** Opens the cash drawer through the receipt printer. */
export async function openCashDrawer(contents: WebContents): Promise<ActionResult> {
  const { drawer, printers } = getSettings();
  if (!drawer.enabled) return { ok: false, error: "No cash drawer is set up. Turn it on in Settings → Cash drawer." };
  const printer = printers.receipt;
  if (!printer) return { ok: false, error: "Choose the receipt printer first: the drawer opens through it." };
  if (!(await printerExists(contents, printer))) return { ok: false, error: `The receipt printer "${printer}" is not connected.` };

  const command = rawPrintCommand(process.platform, printer, drawerKickBytes(drawer.pin));
  return new Promise((resolve) => {
    const child = spawn(command.file, command.args, {
      env: { ...process.env, ...command.env },
      windowsHide: true,
      shell: false,
      stdio: [command.stdin ? "pipe" : "ignore", "ignore", "pipe"],
    });
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => (stderr += chunk.toString("utf8")));
    const timer = setTimeout(() => child.kill(), 20_000);
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ ok: false, error: `Could not reach the printer: ${error.message}` });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ ok: true, message: "Drawer opened." });
      else {
        log.warn(`drawer kick failed (${code}): ${stderr.trim().slice(0, 400)}`);
        const reason = /Exception calling "Send".*?"(.*?)"/s.exec(stderr)?.[1] ?? stderr.trim().split(/\r?\n/)[0] ?? "";
        resolve({ ok: false, error: `The drawer did not open. ${reason}`.trim() });
      }
    });
    if (command.stdin && child.stdin) child.stdin.end(command.stdin);
  });
}

/** A small page printed from Settings to check a printer and its paper size. */
export async function testPrint(kind: PrintKind, rendererDir: string): Promise<ActionResult> {
  const win = new BrowserWindow({ show: false, width: 420, height: 600, webPreferences: securePreferences() });
  try {
    await win.loadFile(join(rendererDir, "test-print.html"), { query: { kind } });
    const result = await printContents(win.webContents, kind);
    if (result.ok && Notification.isSupported() && result.message) {
      new Notification({ title: "Test page sent", body: result.message, silent: true }).show();
    }
    return result;
  } catch (error) {
    return { ok: false, error: `Printing failed: ${error instanceof Error ? error.message : String(error)}` };
  } finally {
    setTimeout(() => win.destroy(), 1_000);
  }
}
