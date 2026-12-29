import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ScreenPicture } from "@/components/landing-home/screen-picture";

it("gives a phone its own capture, not the tablet's shrunk down", () => {
  const out = renderToStaticMarkup(React.createElement(ScreenPicture, { tablet: { src: "/tablet.webp", alt: "Tablet" }, phone: { src: "/phone.webp", alt: "Phone" } }));
  expect(out).toMatch(/<source media="\(max-width: 639px\)" srcSet="\/phone\.webp"/i);
  expect(out).toContain('src="/tablet.webp"');
});
