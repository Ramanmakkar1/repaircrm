# Repairs helper PC app (`desktop/`)

A Windows app for the shop counter. Plug a phone in by USB, press **Diagnose**,
and the app reads the phone's health (battery wear, charge cycles, temperature,
storage, security state and more), lets staff tick the checks USB cannot do
(touch, cameras, speakers, buttons), and saves the report to a repair in
Repairs helper. The report then shows on the repair, as a printable customer
report, and (serial/IMEI masked) in the customer portal.

Electron was chosen over Tauri because the tools it drives (adb,
libimobiledevice) are plain executables a Node main process runs directly,
`electron-builder` produces a signed NSIS installer from one config, and the
same window can load the full web app, which is where the platform desktop app
is headed ("Open Repairs helper" already does this, in its own session).

## How it fits together

```
desktop/src/main      main process: windows, USB tools, shop API client (token lives here)
desktop/src/preload   the fixed bridge exposed to the page as window.rh
desktop/src/renderer  the screen (plain TypeScript + DOM, same tokens as DESIGN.md)
lib/diagnostics       SHARED with the web app: parsers + pass/warn/fail rules
tests/fixtures/diagnostics  sample tool output used by the tests AND by --mock
```

The server never trusts the PC's verdicts: the app uploads the raw readings and
`POST /api/desktop/diagnostics` re-evaluates them with the same rules.

## Signing in (pairing)

1. Anyone signed in to Repairs helper opens **Settings → PC app**
   (`/settings/desktop`) and taps **Get a code** (8 characters, 10 minutes, one use).
2. They type the code into the PC app (Connect screen).
3. The PC receives a `rhd_…` token, stored encrypted with Windows DPAPI
   (Electron `safeStorage`). It acts as that person: deactivating the login, or
   **Disconnect** on the settings page, switches the PC off immediately.

Works the same for password, Google and two-step sign-in (the PC never sees a password).

## Run it

Requires Node 22+.

```sh
cd desktop
npm ci
npm run dev:mock     # sample iPhone + Android phone, sample shop API: no phone, no account needed
npm run smoke        # hidden window, diagnoses both sample phones, prints JSON, exits 0/1
npm run dev          # real phones; connects to https://repairshelper.com
```

Point it at another server (for example a local `npm run dev` of the web app):

```sh
set RH_SERVER_URL=http://localhost:3020   # PowerShell: $env:RH_SERVER_URL="http://localhost:3020"
npm run dev
```

(Or open "Shop web address" on the Connect screen. Only `https://`, or `http://` to localhost, is accepted.)

Flags: `--mock=ios|android|both`, `--mock-server`, `--smoke`,
`--screenshots=DIR` (saves the window at 1024x700, 1280x800, 1366x768 and
1920x1080 and fails if anything scrolls sideways). `npm run typecheck` checks
the app and the shared `lib/diagnostics` code.

## USB tools

```sh
npm run fetch-tools                                   # Android platform-tools (adb)
set LIBIMOBILEDEVICE_ZIP_URL=https://…/libimobiledevice-win-x64.zip
npm run fetch-tools                                   # + iPhone tools
```

Without `vendor/` the app uses the same tools from `PATH`.

- **iPhone** needs Apple's USB driver/service: install **Apple Devices** from the
  Microsoft Store (or iTunes) once on the PC. The phone must be unlocked and
  **Trust This Computer** accepted; the app triggers the prompt and says so.
- **Android** needs **USB debugging** on (the app shows the steps) and "Allow USB
  debugging" accepted on the phone. Remind staff to switch it off afterwards.

## Package and sign

```sh
npm run fetch-tools
npm run package        # release/Repairs helper Setup 0.1.0.exe (NSIS, x64)
npm run package:dir    # unpacked folder, quicker to test
```

Code signing (stops the SmartScreen warning): set `CSC_LINK` (path or base64 of
the `.pfx`) and `CSC_KEY_PASSWORD` before `npm run package`, or configure Azure
Trusted Signing (`win.azureSignOptions` in `electron-builder.yml`). An EV or
Trusted Signing certificate gets SmartScreen reputation fastest. Bump `version`
in `package.json` per release.

## What it can and cannot read

| | iPhone | Android |
|---|---|---|
| Model, OS version, serial | yes | yes |
| IMEI | yes (cellular models, trusted) | **no** (Android 10+ blocks it; staff type it from `*#06#`) |
| Battery health % (full charge vs design) | yes (ioreg `NominalChargeCapacity` / `DesignCapacity`) | when `/sys/class/power_supply/battery/charge_full*` is readable (many phones hide it: "Not read") |
| Cycle count | yes | when the phone exposes it |
| Battery temperature, voltage, level | yes | yes (+ Android's own battery condition) |
| Storage free/total | yes | yes (`/data`) |
| Genuine parts / screen replaced | **no over USB**: staff read Settings → General → About → Parts and Service History (a staff check) | **not detectable on this device** |
| Activation | yes | n/a |
| Root, bootloader, security patch age | n/a | yes (hints) |
| Cameras connected, sensors declared, Wi-Fi/Bluetooth state | n/a | yes |

Anything not readable is reported as **Not read** with the reason, never guessed.
