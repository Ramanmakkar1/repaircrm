# Repairs helper for Windows and macOS (`desktop/`)

The desktop app for shops. Its main window **is** Repairs helper (the live web
app at https://repairshelper.com), in a native frame that adds what a browser
tab cannot do at a counter:

- **Phone diagnostics over USB**: plug a phone in, press Diagnose, save the
  health report to the repair (battery wear, cycles, storage, security…).
  Opened from a repair page, it opens straight to that repair.
- **Counter printing**: receipts, labels, repair tickets and invoices print
  silently to the printer chosen for each, at the paper it holds.
- **Cash drawer**: opened through the receipt printer (ESC/POS).
- **Barcode scanners**: keyboard-mode guns work anywhere; the app keeps the
  keyboard in the web app so a scan never lands in the toolbar.
- Tray with quick actions, launch at sign-in, deep links (`repairshelper://`),
  notifications, auto-update, remembered window size, zoom, offline screen.

The web app is not restyled or forked here: the desktop app loads it, and the
web app can feature-detect the desktop through one small bridge (below).

## How it fits together

```
desktop/src/main/
  main.ts          start-up, single instance, menu/tray/IPC wiring, deep links, test runs
  shell.ts         the main window: toolbar + web app + splash/offline screen (BaseWindow, 3 views)
  web-contents.ts  rules for every window showing the site: navigation, new windows, right-click menu, print-and-close
  urls.ts          PURE: what may load in the app, deep-link parsing, repair id / print kind from a URL
  security.ts      webPreferences, session permissions, global navigation backstop, safe openExternal
  permissions.ts   PURE: camera/mic, notifications, clipboard-write; only for the shop's own site
  ipc.ts sender.ts every IPC call is checked for WHO sent it (sender.ts is pure)
  validate.ts      PURE: every IPC argument is checked before use
  google-auth.ts   PURE: Google sign-in through the system browser (PKCE hand-off)
  diagnostics.ts   the diagnostics window, pairing, shop API client (api.ts), USB tools (devices.ts, tools.ts)
  printing.ts      silent printing per kind, test page, cash drawer (escpos.ts is the pure part)
  updater.ts       electron-updater; update-config.ts (PURE) says where from and when
  settings-store.ts, window-state.ts, menu.ts, tray.ts, log.ts
desktop/src/preload/
  preload.ts       window.rh        (diagnostics screen)
  shell-preload.ts window.rhShell   (toolbar, splash/offline, Settings)
  web-preload.ts   window.repairsHelperDesktop (the web app; see "Bridge")
desktop/src/renderer/   the app's own screens: plain TypeScript + DOM, same tokens as DESIGN.md
desktop/src/shared/     types shared by main and screens (ipc.ts, shell-ipc.ts, settings.ts)
desktop/tests/          unit tests of the pure modules (npm test)
lib/diagnostics         SHARED with the web app: parsers + pass/warn/fail rules
```

## Run it

Requires Node 22+.

```sh
cd desktop
npm ci                 # if electron.exe is missing afterwards: node node_modules/electron/install.js
npm run dev            # the live site (https://repairshelper.com)
npm run dev:local      # a local `npm run dev` of the web app (http://localhost:3020)
npm run dev:mock       # sample iPhone + Android phone, sample shop API for diagnostics
npm run check          # typecheck + lint + unit tests
npm run smoke          # start, load the site, check the bridge, Google hand-off, navigation rules,
                       # open diagnostics (sample phones), open Settings; prints JSON, exit 0/1
npm run screenshots    # every screen at 1024x700, 1366x768, 1920x1080 -> ../../repaircrm-design-refs/desktop-app
```

Other server: `--server=https://…` (or `RH_SERVER_URL`), or Settings → Shop web
address. Only `https://`, or `http://` to localhost, is accepted. Test runs
(`--smoke`, `--screenshots`) use a throw-away profile and open nothing in the
browser.

Flags: `--server=URL`, `--hidden` (start in the tray), `--mock=ios|android|both`,
`--mock-server`, `--smoke`, `--screenshots=DIR`. Logs: Help → Open log folder.

## Keyboard

| | Windows | Mac |
|---|---|---|
| New repair | Ctrl+N | ⌘N |
| Open POS | Ctrl+Shift+P | ⌘⇧P |
| Diagnose a phone (for the repair on screen) | Ctrl+Shift+D | ⌘⇧D |
| Print (silent to the chosen printer) | Ctrl+P | ⌘P |
| Open cash drawer | Ctrl+Shift+O | ⌘⇧O |
| Settings | Ctrl+, | ⌘, |
| Back / Forward | Alt+Left / Alt+Right (and mouse side buttons) | ⌘[ / ⌘] |
| Counter (home) | Alt+Home | ⌘⇧H |
| Reload / Force reload | Ctrl+R, F5 / Ctrl+Shift+R | ⌘R / ⌘⇧R |
| Zoom in / out / actual size | Ctrl+= / Ctrl+- / Ctrl+0 (and Ctrl+wheel) | ⌘= / ⌘- / ⌘0 |

On Windows the menu bar is hidden until Alt is pressed; its shortcuts always
work. The web app's own Ctrl+K search is left alone.

## Signing in

The web app's own sign-in works as in a browser, in a persistent session
(`persist:web`) of its own.

**Continue with Google**: Google blocks sign-in inside embedded browsers, so
the app stops the click on `/api/auth/google/start` and opens it in the default
browser with `native=<S256(verifier)>&app=desktop`. After Google, the server
seals the new session into a two-minute encrypted hand-off and sends the
browser to `repairshelper://google-auth?handoff=…`; Windows brings the app
forward and the app window opens `/api/auth/native/complete?handoff=…&verifier=…`,
which sets the cookie in the app's own session. The verifier never leaves the
app, so another program grabbing the link gets nothing usable. Same design as
the phone apps (lib/google/native-handoff.ts); the server only needed to learn
the second scheme (`app=desktop` → `repairshelper://`). "Connect Google" in
profile settings stays web-only, as in the phone apps.

## Phone diagnostics

Menu, toolbar ("Diagnose phone"), Ctrl+Shift+D, the tray or
`repairshelper://diagnose?ticket=<id>`. On a repair page it opens with that
repair chosen (`GET /api/desktop/tickets?id=`).

Connecting the PC (once): **Connect with my sign-in** uses the person signed
in in the app window (`POST /api/desktop/pair-code` with that session, then the
usual `/api/desktop/pair`), so there is no code to type. Codes from
Settings → PC app (`/settings/desktop`) still work. The token is stored
encrypted with Windows DPAPI / macOS Keychain (Electron `safeStorage`) and acts
as that person; Disconnect on the settings page switches the PC off at once.

The server never trusts the PC's verdicts: the app uploads the raw readings and
`POST /api/desktop/diagnostics` re-evaluates them with the same rules.

### USB tools

```sh
npm run fetch-tools                                   # Android platform-tools (adb)
set LIBIMOBILEDEVICE_ZIP_URL=https://…/libimobiledevice-win-x64.zip
npm run fetch-tools                                   # + iPhone tools
```

Without `vendor/` the app uses the same tools from `PATH` (on a Mac also
`/opt/homebrew/bin`: `brew install libimobiledevice android-platform-tools`).

- **iPhone** needs Apple's USB driver/service on Windows: install **Apple Devices**
  from the Microsoft Store (or iTunes) once. Unlock the phone and tap **Trust**.
- **Android** needs **USB debugging** on and "Allow USB debugging" accepted.
  Remind staff to switch it off afterwards.

What can and cannot be read:

| | iPhone | Android |
|---|---|---|
| Model, OS version, serial | yes | yes |
| IMEI | yes (cellular models, trusted) | **no** (Android 10+ blocks it; staff type it from `*#06#`) |
| Battery health % | yes | when the phone exposes `charge_full*` |
| Cycle count | yes | when the phone exposes it |
| Battery temperature, voltage, level | yes | yes |
| Storage free/total | yes | yes |
| Genuine parts / screen replaced | **no over USB** (a staff check) | **not detectable** |
| Root, bootloader, security patch age | n/a | yes (hints) |

Anything not readable is reported as **Not read** with the reason, never guessed.

## Counter hardware

**Printers** (Settings → Printers): one printer per kind of printout:

| Kind | Pages |
|---|---|
| Receipts | `/print/receipts/…` (80 mm slip) |
| Labels | `/print/labels/…`, `/inventory/<id>/label` |
| Repair tickets | `/print/tickets/…` |
| Invoices and other pages | every other `/print/…` page (invoices, estimates, statements, reports…) |

With a printer chosen, the web app's own Print buttons (`window.print()`) and
Ctrl+P print silently to it at the printer's own paper size, with the page's
own `@page` margins. Without one, the print dialog opens. "Print receipts
straight away" prints the receipt the moment the POS opens it, without a
preview window, and closes it; if printing fails, the window shows instead.
"Test page" prints a sample to check a printer.

**Cash drawer** (Settings → Cash drawer): for a drawer cabled to the receipt
printer's DK port. The app sends `ESC p 0 25 250` (pin 2; pin 5 selectable) as a
RAW job through the Windows spooler (winspool.drv via PowerShell, no native
module) or CUPS (`lp -o raw`) on a Mac. Optional after every receipt; also
File → Open cash drawer, the tray, and `window.repairsHelperDesktop.openCashDrawer()`
(allowed from `/pos` and receipt pages only). Many receipt-printer drivers can
also kick the drawer themselves (Epson/Star driver setting "open cash drawer"),
which is the fallback if a driver refuses RAW jobs.

**Barcode scanners**: USB/Bluetooth guns in keyboard (HID keyboard) mode work
anywhere; the web app already tells a scan from typing by timing
(components/scan/use-hardware-scanner.ts). The desktop app keeps keyboard focus
in the web app: a click on the toolbar hands focus straight back, and focusing
the window focuses the page (or the offline screen). Settings has a scan test
field. Raw HID/USB/serial device access is refused (not needed).

**Not tested on real hardware** (none was attached when this was built): silent
printing to a thermal or label printer, paper sizes, the drawer kick, and a
physical scanner. The code paths run (printer list, test page, dialog
fallback), but each needs a check at a real counter.

## Bridge for the web app

The web app's window (and only pages of the shop's own site) gets:

```ts
window.repairsHelperDesktop?: {
  isDesktop: true;
  version: string;                       // "0.2.0"
  platform: "windows" | "mac" | "linux";
  diagnosePhone(ticketId?: string): Promise<void>;   // opens diagnostics, for that repair
  print(): Promise<{ ok: boolean; message?: string; error?: string }>;  // this page, per its kind
  openCashDrawer(): Promise<{ ok: boolean; message?: string; error?: string }>; // /pos and receipts only
}
```

`window.print()` is already routed through `print()`, so nothing in the web app
has to change. A "Diagnose on this PC" button on the repair page could call
`diagnosePhone(id)` when the bridge is present. The user agent ends in
`RepairsHelperDesktop/<version>`.

## Security

Electron's checklist, in `security.ts`:

- Every window: `contextIsolation`, `sandbox`, no `nodeIntegration` (also not in
  workers or subframes), no `<webview>`, `webSecurity`, no insecure content,
  no navigation on drag-and-drop; `app.enableSandbox()`.
- The site runs in its own persistent session; the app's screens in another.
- Permissions: camera/microphone (audio/video only, never screen capture),
  notifications and clipboard-write, only for the shop's own origin; everything
  else, and every other site, refused. HID/USB/serial device access refused.
- Navigation allow-list (`urls.ts → decideNavigation`): the shop's origin and
  Stripe's hosted checkout/billing/Connect pages stay in the app; other
  http(s), mailto: and tel: links open in the default browser; everything else
  (file:, javascript:, custom schemes) is blocked. New windows: same-site pages
  open in an app window, the rest in the browser.
- IPC: each channel answers only its own screen (checked by frame URL) and
  checks every argument (`validate.ts`). The web bridge answers only the
  shop's origin.
- The app's own pages have a strict CSP (`script-src 'self'; connect-src 'none'`,
  no inline script or style).
- The pairing token stays in the main process, encrypted at rest.

## Updates

electron-updater with GitHub Releases of `Ramanmakkar1/repaircrm`
(`electron-builder.yml → publish`, `src/main/update-config.ts`). The installed
app checks a minute after start and every 4 hours, downloads quietly, says
"Update ready" once, and installs on the next restart (or "Restart to update"
in the toolbar, menu or Settings). The beta channel also takes pre-releases.

To ship a version: bump `version` in package.json, then with `GH_TOKEN` set
(a token with `repo` scope, never committed) run `npm run release`. It uploads a
**draft** release (installer, blockmap, `latest.yml`); publish the draft on
GitHub and installed apps pick it up. `npm run package` never publishes.

**If the repository is private**, installed apps cannot read its releases
(they would need a token, and a token must never ship in the app). Use a public
releases-only repository (change `owner`/`repo` in both places) or a `generic`
provider pointing at a download folder on repairshelper.com.

## Package and sign

```sh
npm run fetch-tools     # bundle adb (and the iPhone tools) into the installer
npm run package         # release/Repairs-helper-Setup-<version>.exe (NSIS, x64, per-user, unsigned)
npm run package:dir     # release/win-unpacked/, quicker to test
npm run package:mac     # on a Mac: release/*.dmg + *.zip (arm64 and x64)
```

Icons are made from the brand master by `npm run icons`
(scripts/make-icons.py → build/icon.ico, icon.icns, icon.png, tray icons).

**Windows code signing** (stops SmartScreen's "unknown publisher"): an OV/EV
code-signing certificate, or **Azure Trusted Signing** (cheapest; needs a
verified organization). With a `.pfx`: set `CSC_LINK` (path or base64) and
`CSC_KEY_PASSWORD` before `npm run package`. With Trusted Signing: fill
`win.azureSignOptions` in electron-builder.yml and set `AZURE_TENANT_ID`,
`AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`. Sign every release.

**macOS**: needs an Apple Developer Program membership. Build on a Mac with a
"Developer ID Application" certificate in the keychain (or `CSC_LINK`), then
notarize: set `notarize: true` in electron-builder.yml and `APPLE_ID`,
`APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`. Unsigned Mac builds do not
auto-update. Hardened-runtime entitlements (camera, microphone, network) are
in build/entitlements.mac.plist.
