/**
 * ESC/POS bytes for the cash drawer, and the scripts that send raw bytes to a
 * printer. Pure (no Electron, no child processes), so it is unit tested;
 * drawer.ts runs them.
 *
 * A counter cash drawer is not a USB device: it plugs into the receipt
 * printer's "DK" (drawer kick) RJ11/RJ12 port, and the printer fires the
 * drawer's solenoid when it receives
 *
 *     ESC p m t1 t2      1B 70 m t1 t2
 *
 * m = 0 for connector pin 2 (almost every drawer), 1 for pin 5 (a second
 * drawer); t1/t2 = on/off time in 2 ms units. 25/250 (50 ms on, 500 ms off)
 * is the Epson default that every ESC/POS printer we know accepts.
 */

export function drawerKickBytes(pin: 2 | 5 = 2): Buffer {
  return Buffer.from([0x1b, 0x70, pin === 5 ? 0x01 : 0x00, 0x19, 0xfa]);
}

/**
 * Windows: a PowerShell script that sends bytes to a printer as a RAW job
 * through the print spooler (winspool.drv: OpenPrinter, StartDocPrinter with
 * the "RAW" datatype, WritePrinter). The printer name and the bytes arrive in
 * environment variables (RH_PRINTER, RH_BYTES as base64), never in the script
 * text, so no name can inject anything.
 *
 * Works with the printer makers' own drivers (Epson TM, Star, Bixolon, and
 * "Generic / Text Only"). A driver that refuses RAW jobs (some class v4
 * drivers) makes the script fail with a message; Settings shows it.
 */
export const WINDOWS_RAW_PRINT_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class RhRawPrint {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DocInfo { public string pDocName; public string pOutputFile; public string pDataType; }
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool OpenPrinter(string name, out IntPtr handle, IntPtr defaults);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool ClosePrinter(IntPtr handle);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern int StartDocPrinter(IntPtr handle, int level, [In] DocInfo info);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndDocPrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool StartPagePrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndPagePrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool WritePrinter(IntPtr handle, byte[] bytes, int count, out int written);
  public static void Send(string printer, byte[] bytes) {
    IntPtr h;
    if (!OpenPrinter(printer, out h, IntPtr.Zero)) throw new Exception("Could not open the printer (error " + Marshal.GetLastWin32Error() + ").");
    try {
      DocInfo info = new DocInfo(); info.pDocName = "Repairs helper: open cash drawer"; info.pDataType = "RAW";
      if (StartDocPrinter(h, 1, info) == 0) throw new Exception("The printer refused a raw job (error " + Marshal.GetLastWin32Error() + ").");
      try {
        StartPagePrinter(h);
        int written;
        if (!WritePrinter(h, bytes, bytes.Length, out written) || written != bytes.Length) throw new Exception("Writing to the printer failed (error " + Marshal.GetLastWin32Error() + ").");
        EndPagePrinter(h);
      } finally { EndDocPrinter(h); }
    } finally { ClosePrinter(h); }
  }
}
"@
[RhRawPrint]::Send($env:RH_PRINTER, [Convert]::FromBase64String($env:RH_BYTES))
`;

/** PowerShell's -EncodedCommand form: base64 of the UTF-16LE script (no quoting at all). */
export function encodePowerShell(script: string): string {
  return Buffer.from(script, "utf16le").toString("base64");
}

/** How each platform sends raw bytes. Never through a shell; arguments are an array. */
export function rawPrintCommand(
  platform: NodeJS.Platform,
  printer: string,
  bytes: Buffer,
): { file: string; args: string[]; env: Record<string, string>; stdin: Buffer | null } {
  if (platform === "win32") {
    return {
      file: "powershell.exe",
      args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodePowerShell(WINDOWS_RAW_PRINT_SCRIPT)],
      env: { RH_PRINTER: printer, RH_BYTES: bytes.toString("base64") },
      stdin: null,
    };
  }
  // macOS / Linux: CUPS. "-o raw" passes the bytes to the printer untouched.
  return { file: "lp", args: ["-d", printer, "-o", "raw", "-t", "Repairs helper: open cash drawer", "-"], env: {}, stdin: bytes };
}
