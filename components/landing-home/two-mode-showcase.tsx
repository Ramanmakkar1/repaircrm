import Image from "next/image";

import { Band, Reveal, SectionHead } from "./section";
import { SCREENS, type Picture } from "./visuals";

const MODES: { picture: Picture; title: string; line: string }[] = [
  {
    picture: SCREENS.salesTablet,
    title: "Easy mode at the counter",
    line: "Big picture tiles for check-ins, sales and pickups on the counter tablet.",
  },
  {
    picture: SCREENS.stockLaptop,
    title: "Full view at the desk",
    line: "Stock, purchase orders and daily reports with every detail, one switch away.",
  },
];

/** Two ways to work, shown as the real screens on glossy devices. */
export function TwoModeShowcase() {
  return (
    <Band tone="dark" id="modes" labelledBy="modes-heading">
      <SectionHead
        id="modes-heading"
        title="Simple at the counter. Deep at the desk."
        lede="One workspace with two focused modes: touch-first for the front desk, full detail for the back office."
      />
      <div className="mt-10 grid grid-cols-1 items-end gap-10 sm:mt-14 lg:grid-cols-2 lg:gap-8">
        {MODES.map((mode, i) => (
          <Reveal as="figure" key={mode.title} delay={i * 90} className="lp-mode">
            <Image
              src={mode.picture.src}
              width={mode.picture.w}
              height={mode.picture.h}
              alt={mode.picture.alt}
              sizes="(min-width: 1024px) 560px, 94vw"
              className="h-auto w-full"
            />
            <figcaption className="mt-5 text-center">
              <h3 className="text-xl font-bold tracking-[-0.015em]">{mode.title}</h3>
              <p className="lp-band-muted mt-1.5 text-body">{mode.line}</p>
            </figcaption>
          </Reveal>
        ))}
      </div>
    </Band>
  );
}
