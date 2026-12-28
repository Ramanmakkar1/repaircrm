import { Archivo } from "next/font/google";

/**
 * The public site's one typeface. Archivo was drawn for signs and labels, and
 * its width axis gives headlines a sturdier cut (landing.css, site.css) without
 * loading a second family. Self-hosted by next/font.
 */
export const siteFont = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  variable: "--site-font-sans",
});
