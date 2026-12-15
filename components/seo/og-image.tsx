import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * The share card for public pages: the husky, the wordmark, a small label
 * and the page's own headline on the website's 3D stage (night navy, the
 * glossy repair objects on the right). Routes export `size`/`contentType` from here and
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

let stage: Promise<string> | null = null;
/** The 3D stage the website opens on, with the glossy repair objects on the right. */
function stageDataUrl(): Promise<string> {
  stage ??= readFile(join(process.cwd(), "public/marketing/3d/og-stage.jpg")).then(
    (buf) => `data:image/jpeg;base64,${buf.toString("base64")}`,
  );
  return stage;
}

export async function renderOgImage({ label, title }: { label: string; title: string }) {
  const [mark, backdrop] = await Promise.all([huskyDataUrl(), stageDataUrl()]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#070b16",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> */}
        <img src={backdrop} width={1200} height={630} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "60px 72px",
            width: 760,
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain <img> */}
            <img src={mark} width={64} height={64} alt="" />
            <div style={{ display: "flex", fontSize: 34, letterSpacing: -1 }}>
              <span style={{ fontWeight: 500 }}>Repairs&nbsp;</span>
              <span style={{ fontWeight: 700, color: "#60a5fa" }}>helper</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 600, color: "#93c5fd" }}>{label}</div>
            <div
              style={{
                display: "flex",
                marginTop: 18,
                fontSize: title.length > 48 ? 54 : 64,
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: -2,
              }}
            >
              {title}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#a8b4c7" }}>
            repairshelper.com · Free during early access
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
