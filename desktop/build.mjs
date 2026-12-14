// Bundles the PC app with esbuild: main process (Node), preloads (sandboxed),
// and the app's own screens (browser). The diagnostics rules are imported
// straight from the web app's ../lib/diagnostics so the counter and the server
// judge a phone the same way. Sample tool output for --mock mode comes from
// ../tests/fixtures.
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const common = {
  bundle: true,
  sourcemap: true,
  logLevel: "warning",
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  loader: { ".txt": "text", ".xml": "text" },
};
const node = { ...common, platform: "node", target: "node22", format: "cjs" };
const browser = { ...common, platform: "browser", target: "chrome130", format: "iife" };

rmSync("dist", { recursive: true, force: true });

await Promise.all([
  // electron-updater stays a real dependency (node_modules in the package), not bundled.
  build({ ...node, entryPoints: ["src/main/main.ts"], outfile: "dist/main/main.js", external: ["electron", "electron-updater"] }),
  build({ ...node, entryPoints: ["src/preload/preload.ts"], outfile: "dist/preload/preload.js", external: ["electron"] }),
  build({ ...node, entryPoints: ["src/preload/shell-preload.ts"], outfile: "dist/preload/shell-preload.js", external: ["electron"] }),
  build({ ...node, entryPoints: ["src/preload/web-preload.ts"], outfile: "dist/preload/web-preload.js", external: ["electron"] }),
  ...["app", "toolbar", "overlay", "settings", "test-print"].map((name) =>
    build({ ...browser, entryPoints: [`src/renderer/${name}.ts`], outfile: `dist/renderer/${name}.js` }),
  ),
]);

mkdirSync("dist/renderer", { recursive: true });
mkdirSync("dist/assets", { recursive: true });
// electron-builder's extraResources needs these to exist even before fetch-tools.
mkdirSync("vendor/android", { recursive: true });
mkdirSync("vendor/ios", { recursive: true });
for (const file of ["index.html", "styles.css", "toolbar.html", "overlay.html", "settings.html", "shell.css", "test-print.html", "test-print.css"]) {
  cpSync(`src/renderer/${file}`, `dist/renderer/${file}`);
}
cpSync("src/renderer/assets", "dist/renderer/assets", { recursive: true });
// Window, tray and notification icons (made by scripts/make-icons.py).
for (const file of ["icon.ico", "icon.png", "tray.ico", "tray.png", "tray@2x.png"]) cpSync(`build/${file}`, `dist/assets/${file}`);
