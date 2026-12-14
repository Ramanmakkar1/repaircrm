// Bundles the PC app with esbuild: main process (Node), preload (sandboxed),
// renderer (browser). The diagnostics rules are imported straight from the web
// app's ../lib/diagnostics so the counter and the server judge a phone the same
// way. Sample tool output for --mock mode comes from ../tests/fixtures.
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const common = {
  bundle: true,
  sourcemap: true,
  logLevel: "warning",
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  loader: { ".txt": "text", ".xml": "text" },
};

await Promise.all([
  build({ ...common, entryPoints: ["src/main/main.ts"], outfile: "dist/main/main.js", platform: "node", target: "node22", format: "cjs", external: ["electron"] }),
  build({ ...common, entryPoints: ["src/preload/preload.ts"], outfile: "dist/preload/preload.js", platform: "node", target: "node22", format: "cjs", external: ["electron"] }),
  build({ ...common, entryPoints: ["src/renderer/app.ts"], outfile: "dist/renderer/app.js", platform: "browser", target: "chrome130", format: "iife" }),
]);

mkdirSync("dist/renderer", { recursive: true });
// electron-builder's extraResources needs these to exist even before fetch-tools.
mkdirSync("vendor/android", { recursive: true });
mkdirSync("vendor/ios", { recursive: true });
cpSync("src/renderer/index.html", "dist/renderer/index.html");
cpSync("src/renderer/styles.css", "dist/renderer/styles.css");
