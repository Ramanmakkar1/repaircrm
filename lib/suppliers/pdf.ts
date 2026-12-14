/**
 * A very small PDF writer: Letter pages, Helvetica and Helvetica-Bold, text and
 * hairlines. Enough for a purchase order a supplier can open, print and file,
 * with no dependency and no headless browser (the app also runs as a Worker).
 *
 * Text is WinAnsi (Latin-1); anything outside it is replaced, so a part name
 * pasted with emoji still produces a valid file.
 */

export const PAGE_WIDTH = 612;
export const PAGE_HEIGHT = 792;

type Font = "regular" | "bold";

/** Helvetica advance widths (per 1000 em) for the characters that are not ~average. */
const NARROW: Record<string, number> = {
  " ": 278, ",": 278, ".": 278, ":": 278, ";": 278, "'": 191, "|": 260, "!": 278,
  i: 222, j: 222, l: 222, f: 278, t: 278, r: 333, I: 278, "-": 333, "(": 333, ")": 333,
  "/": 278, "[": 278, "]": 278,
};
const WIDE: Record<string, number> = {
  m: 833, w: 722, M: 833, W: 944, "@": 1015, "%": 889, "#": 556, "&": 667,
};

/** Approximate rendered width in points; generous so truncation never overlaps a column. */
export function textWidth(text: string, size: number, font: Font = "regular"): number {
  let units = 0;
  for (const char of text) {
    if (char in NARROW) units += NARROW[char];
    else if (char in WIDE) units += WIDE[char];
    else if (/[0-9$]/.test(char)) units += 556;
    else if (/[A-Z]/.test(char)) units += 667;
    else units += 556;
  }
  return (units / 1000) * size * (font === "bold" ? 1.06 : 1);
}

/** Cuts text to fit a width, ending with "..." when it had to. */
export function fitText(text: string, maxWidth: number, size: number, font: Font = "regular"): string {
  if (textWidth(text, size, font) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && textWidth(`${out}...`, size, font) > maxWidth) out = out.slice(0, -1);
  return `${out.trimEnd()}...`;
}

/** Word-wraps text to a width. */
export function wrapText(text: string, maxWidth: number, size: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size) <= maxWidth) line = next;
      else {
        if (line) lines.push(line);
        line = fitText(word, maxWidth, size);
      }
    }
    lines.push(line);
  }
  return lines;
}

const REPLACEMENTS: Record<string, string> = {
  "—": "-", "–": "-", "‘": "'", "’": "'", "“": '"', "”": '"',
  "…": "...", " ": " ", "•": "*",
};

/** To a WinAnsi-safe PDF string literal body. */
function pdfString(text: string): string {
  let out = "";
  for (const char of text) {
    const mapped = REPLACEMENTS[char] ?? char;
    for (const c of mapped) {
      const code = c.charCodeAt(0);
      if (c === "\\" || c === "(" || c === ")") out += `\\${c}`;
      else if (code >= 32 && code <= 126) out += c;
      else if (code >= 160 && code <= 255) out += `\\${code.toString(8).padStart(3, "0")}`;
      else out += "?";
    }
  }
  return out;
}

export class PdfDocument {
  private pages: string[][] = [];

  addPage(): void {
    this.pages.push([]);
  }

  get pageCount(): number {
    return this.pages.length;
  }

  private get ops(): string[] {
    if (this.pages.length === 0) this.addPage();
    return this.pages[this.pages.length - 1];
  }

  /** Text at (x, y) from the bottom-left. `align: "right"` puts its right edge at x. */
  text(x: number, y: number, text: string, options: { size?: number; font?: Font; align?: "left" | "right"; gray?: boolean } = {}): void {
    const size = options.size ?? 10;
    const font = options.font ?? "regular";
    const left = options.align === "right" ? x - textWidth(text, size, font) : x;
    const color = options.gray ? "0.4 g" : "0 g";
    this.ops.push(`BT ${color} /${font === "bold" ? "F2" : "F1"} ${size} Tf ${left.toFixed(2)} ${y.toFixed(2)} Td (${pdfString(text)}) Tj ET`);
  }

  line(x1: number, y1: number, x2: number, y2: number, width = 0.5): void {
    this.ops.push(`0.8 G ${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  }

  /** Writes something on every page, e.g. "Page 1 of 2". */
  onEveryPage(draw: (page: number, total: number) => void): void {
    const saved = this.pages;
    saved.forEach((_, index) => {
      this.pages = [saved[index]];
      draw(index + 1, saved.length);
    });
    this.pages = saved;
  }

  toBytes(): Uint8Array {
    if (this.pages.length === 0) this.addPage();
    const objects: string[] = [];
    const pageIds: number[] = [];
    // 1 catalog, 2 pages, 3 F1, 4 F2, then a page + content pair per page.
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    let next = 5;
    for (const ops of this.pages) {
      const pageId = next++;
      const contentId = next++;
      pageIds.push(pageId);
      const stream = ops.join("\n");
      objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
      objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    }
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

    // Every character above is 7-bit (pdfString escapes the rest), so string
    // length is byte length and the xref offsets are exact.
    let out = "%PDF-1.4\n";
    const offsets: number[] = [];
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = out.length;
      out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xref = out.length;
    out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id++) {
      out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
    }
    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}
