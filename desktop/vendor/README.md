# vendor/

USB tools the PC app runs. Not committed: fill with `npm run fetch-tools`
(see `scripts/fetch-tools.mjs`). `electron-builder` copies these folders to
`resources/tools/` in the installer.

- `android/` — `adb.exe`, `AdbWinApi.dll`, `AdbWinUsbApi.dll` (Android SDK platform-tools)
- `ios/` — `idevice_id.exe`, `ideviceinfo.exe`, `idevicepair.exe`, `idevicediagnostics.exe` and DLLs (libimobiledevice, LGPL-2.1)

Without them the app falls back to the same tools on `PATH`.
