import { describe, expect, it } from "vitest";

import { drawerKickBytes, encodePowerShell, rawPrintCommand, WINDOWS_RAW_PRINT_SCRIPT } from "../src/main/escpos";

describe("cash drawer pulse", () => {
  it("is ESC p m t1 t2 for pin 2 and pin 5", () => {
    expect([...drawerKickBytes(2)]).toEqual([0x1b, 0x70, 0x00, 0x19, 0xfa]);
    expect([...drawerKickBytes(5)]).toEqual([0x1b, 0x70, 0x01, 0x19, 0xfa]);
  });

  it("goes to Windows' spooler with the printer name outside the script", () => {
    const name = `Receipt"; Remove-Item C:\\ -Recurse; "`;
    const cmd = rawPrintCommand("win32", name, drawerKickBytes(2));
    expect(cmd.file).toBe("powershell.exe");
    expect(cmd.args).toContain("-EncodedCommand");
    expect(cmd.args.join(" ")).not.toContain("Remove-Item");
    expect(cmd.env).toEqual({ RH_PRINTER: name, RH_BYTES: "G3AAGfo=" });
    const script = Buffer.from(cmd.args[cmd.args.length - 1], "base64").toString("utf16le");
    expect(script).toBe(WINDOWS_RAW_PRINT_SCRIPT);
    expect(script).toContain('pDataType = "RAW"');
    expect(script).toContain("$env:RH_PRINTER");
    expect(encodePowerShell("a")).toBe("YQA=");
  });

  it("goes to CUPS as a raw job on macOS, through stdin", () => {
    const cmd = rawPrintCommand("darwin", "Star_TSP143", drawerKickBytes(2));
    expect(cmd).toMatchObject({ file: "lp", stdin: drawerKickBytes(2) });
    expect(cmd.args).toEqual(["-d", "Star_TSP143", "-o", "raw", "-t", "Repairs helper: open cash drawer", "-"]);
  });
});
