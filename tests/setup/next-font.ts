import { vi } from "vitest";

/**
 * next/font only works inside the Next compiler. The root layout loads Manrope
 * for the whole app, so any test that imports it (metadata, SEO) needs the
 * loader to return plain class names instead.
 */
vi.mock("next/font/google", () => {
  const font = () => ({ className: "font-mock", variable: "font-mock-var", style: { fontFamily: "mock" } });
  return { Manrope: font, Roboto: font };
});
