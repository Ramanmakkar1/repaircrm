import Image from "next/image";

import { OBJECTS, type ObjectName } from "@/components/stage/objects";
import { DEVICE_CATEGORIES } from "./data";
import { Band, Reveal, SectionHead } from "./section";
import { PHOTOS } from "./visuals";

const BENCHES = [
  { picture: PHOTOS.phone, label: "Phones & tablets", line: "Screens, batteries, charge ports and board work." },
  { picture: PHOTOS.laptop, label: "Laptops & PCs", line: "Upgrades, keyboards, data and diagnostics." },
  { picture: PHOTOS.console, label: "Game consoles", line: "HDMI ports, fans, drives and controllers." },
  { picture: PHOTOS.counter, label: "The front counter", line: "Check-ins, quotes, pickups and payments." },
] as const;

const CHIPS: Record<(typeof DEVICE_CATEGORIES)[number]["id"], ObjectName> = {
  phones: "phone",
  laptops: "laptop",
  tablets: "tablet",
  consoles: "controller",
  tvs: "tv",
  micro: "soldering",
};

/** Who it is for: real benches, then every kind of device as a small 3D chip. */
export function BenchSection() {
  return (
    <Band tone="light" id="devices" labelledBy="bench-title">
      <SectionHead
        id="bench-title"
        eyebrow="Built for every bench"
        title="One app for the whole repair shop."
        lede="From the counter to micro-soldering, every repair runs through the same clean system."
      />

      <ul className="lp-bench-grid mt-10 sm:mt-12">
        {BENCHES.map((bench, i) => (
          <Reveal as="li" key={bench.label} delay={i * 70} className="lp-bench-card">
            <Image
              src={bench.picture.src}
              width={bench.picture.w}
              height={bench.picture.h}
              alt={bench.picture.alt}
              sizes="(min-width: 1024px) 580px, (min-width: 640px) 46vw, 92vw"
              className="h-full w-full object-cover"
            />
            <div className="lp-bench-caption">
              <h3 className="text-lead font-bold">{bench.label}</h3>
              <p className="text-label">{bench.line}</p>
            </div>
          </Reveal>
        ))}
      </ul>

      <ul aria-label="Devices Repairs helper is set up for" className="mt-8 flex flex-wrap justify-center gap-2 sm:gap-3">
        {DEVICE_CATEGORIES.map((item) => {
          const o = OBJECTS[CHIPS[item.id]];
          return (
            <li key={item.id} className="lp-device-chip">
              <Image src={o.src} alt="" width={o.w} height={o.h} sizes="40px" className="h-8 w-auto object-contain" />
              <span>{item.label}</span>
            </li>
          );
        })}
      </ul>
    </Band>
  );
}
