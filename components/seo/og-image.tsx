import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * The share card for public pages: the husky, the wordmark, a small label
 * and the page's own headline on bench-mat blue, with the yellow claim tag. Routes export `size`/`contentType` from here and
 * call `renderOgImage`; every route that uses it is prerendered at build, so
 * the file read below never runs on a request.
 */

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

let husky: Promise<string> | null = null;
function huskyDataUrl(): Promise<string> {
  husky ??= readFile(join(process.cwd(), "public/brand/husky-mark-blue.png")).then(
    (buf) => `data:image/png;base64,${buf.toString("base64")}`,
  );
  return husky;
}

export async function renderOgImage({ label, title }: { label: string; title: string }) {
  const mark = await huskyDataUrl();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#1b46b4",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "60px 72px",
            width: 1200,
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> */}
            <img src={mark} width={64} height={64} alt="" />
            <div style={{ display: "flex", fontSize: 34, letterSpacing: -1 }}>
              <span style={{ fontWeight: 500 }}>Repairs&nbsp;</span>
              <span style={{ fontWeight: 700, color: "#f8cf3b" }}>helper</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignSelf: "flex-start", padding: "8px 18px", background: "#f8cf3b", color: "#10151f", fontSize: 26, fontWeight: 700, borderRadius: 4 }}>{label}</div>
            <div
              style={{
                display: "flex",
                marginTop: 24,
                maxWidth: 1000,
                fontSize: title.length > 48 ? 68 : 80,
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: -2,
              }}
            >
              {title}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#e4ebfb" }}>
            repairshelper.com · Free during the beta
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
