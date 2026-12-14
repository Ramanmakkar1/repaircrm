/**
 * Small, forgiving text parsers for the output of the command-line tools the
 * PC app runs (ideviceinfo, idevicediagnostics, adb shell). Pure functions:
 * text in, values out, never a throw. A tool that printed an error, nothing,
 * or something unexpected simply yields no values.
 */

/** "Key: Value" lines (ideviceinfo, dumpsys battery). Indented lines are kept, trimmed. */
export function parseColonLines(text: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!text) return out;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const at = line.indexOf(":");
    if (at <= 0) continue;
    const key = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    if (!key || key in out) continue;
    out[key] = value;
  }
  return out;
}

/** Android `getprop`: `[ro.product.model]: [Pixel 7]`. */
export function parseGetprop(text: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!text) return out;
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*\[([^\]]+)\]\s*:\s*\[(.*)\]\s*$/.exec(line);
    if (match) out[match[1]] = match[2];
  }
  return out;
}

/** A finite number from a string, or null. Accepts "1234", " 12.5 ", "-3". */
export function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const trimmed = value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function toBool(value: string | null | undefined): boolean | null {
  if (value === null || value === undefined) return null;
  const v = value.trim().toLowerCase();
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return null;
}

/** A trimmed non-empty string, or null. */
export function clean(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const v = value.trim();
  return v ? v : null;
}

// ---------------------------------------------------------------------------
// Apple XML property lists (idevicediagnostics ioregentry … prints one)
// ---------------------------------------------------------------------------

export type PlistValue = string | number | boolean | PlistValue[] | { [key: string]: PlistValue } | null;

/**
 * A minimal XML plist reader: dict, array, key, string, integer, real, true,
 * false, date and data. Enough for ioreg battery entries; anything it does not
 * recognise becomes null rather than an exception.
 */
export function parsePlist(xml: string | null | undefined): PlistValue {
  if (!xml) return null;
  const tokens = [...xml.matchAll(/<(\/?)(\w+)(\s*\/)?>|([^<]+)/g)];
  let i = 0;

  function skipText() {
    while (i < tokens.length && tokens[i][4] !== undefined) i++;
  }

  function readText(): string {
    let text = "";
    while (i < tokens.length && tokens[i][4] !== undefined) {
      text += tokens[i][4];
      i++;
    }
    return decodeEntities(text);
  }

  function readValue(): PlistValue {
    skipText();
    const token = tokens[i];
    if (!token) return null;
    const [, closing, tag, selfClosing] = token;
    if (closing) return null;
    i++;
    if (selfClosing) {
      if (tag === "true") return true;
      if (tag === "false") return false;
      if (tag === "dict") return {};
      if (tag === "array") return [];
      return null;
    }
    switch (tag) {
      case "plist": {
        const value = readValue();
        skipTo("plist");
        return value;
      }
      case "dict": {
        const dict: { [key: string]: PlistValue } = {};
        for (;;) {
          skipText();
          const next = tokens[i];
          if (!next) return dict;
          if (next[1] && next[2] === "dict") {
            i++;
            return dict;
          }
          if (next[2] === "key" && !next[1]) {
            i++;
            const key = readText();
            skipTo("key");
            dict[key] = readValue();
            continue;
          }
          // Stray element: consume it so the loop always advances.
          readValue();
        }
      }
      case "array": {
        const list: PlistValue[] = [];
        for (;;) {
          skipText();
          const next = tokens[i];
          if (!next) return list;
          if (next[1] && next[2] === "array") {
            i++;
            return list;
          }
          list.push(readValue());
        }
      }
      case "string":
      case "date":
      case "data": {
        const text = readText();
        skipTo(tag);
        return tag === "data" ? text.replace(/\s+/g, "") : text;
      }
      case "integer":
      case "real": {
        const text = readText();
        skipTo(tag);
        const n = Number(text.trim());
        return Number.isFinite(n) ? n : null;
      }
      case "true":
        skipTo("true");
        return true;
      case "false":
        skipTo("false");
        return false;
      default:
        skipTo(tag);
        return null;
    }
  }

  function skipTo(tag: string) {
    while (i < tokens.length) {
      const token = tokens[i];
      i++;
      if (token[1] && token[2] === tag) return;
    }
  }

  // Skip the XML declaration and DOCTYPE, which the tokenizer sees as text.
  while (i < tokens.length && tokens[i][2] !== "plist" && tokens[i][2] !== "dict") i++;
  return readValue();
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

export function plistDict(value: PlistValue | undefined): { [key: string]: PlistValue } | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

export function plistNumber(value: PlistValue | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
