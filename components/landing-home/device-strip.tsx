import Image from "next/image";

import { OBJECTS, type ObjectName } from "@/components/stage/objects";
import { DEVICE_CATEGORIES } from "./data";

const PICTURES: Record<(typeof DEVICE_CATEGORIES)[number]["id"], ObjectName> = {
  phones: "phone",
  laptops: "laptop",
  tablets: "tablet",
  consoles: "controller",
  tvs: "tv",
  micro: "soldering",
};

/** What the shop fixes: one glossy object per kind of device, in a row of tiles. */
export function DeviceStrip() {
  return (
    <section
      id="devices"
      aria-labelledby="device-strip-title"
      className="border-b py-14 sm:py-16"
      style={{
        backgroundColor: "var(--lp-surface)",
        borderColor: "var(--lp-border)",
      }}
    >
      <div className="lp-container flex flex-col items-center gap-8 text-center">
        <div>
          <h2
            id="device-strip-title"
            className="font-extrabold tracking-[-0.03em]"
            style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", lineHeight: 1.15, color: "var(--lp-ink)" }}
          >
            Built for every bench
          </h2>
          <p className="mt-2 text-body" style={{ color: "var(--lp-muted)" }}>
            Phones to consoles to board-level work: one app for the whole shop.
          </p>
        </div>

        <ul className="grid w-full grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-6">
          {DEVICE_CATEGORIES.map((item) => {
            const o = OBJECTS[PICTURES[item.id]];
            return (
              <li
                key={item.id}
                className="lp-device-tile flex flex-col items-center gap-2 rounded-[18px] border px-2 pb-3 pt-4 text-label font-semibold sm:text-[14.5px]"
                style={{ backgroundColor: "var(--lp-card)", borderColor: "var(--lp-border)", color: "var(--lp-ink)" }}
              >
                <span className="lp-device-art flex h-[64px] w-full items-center justify-center sm:h-[84px]">
                  <Image src={o.src} alt="" width={o.w} height={o.h} sizes="96px" className="h-full w-auto max-w-[88%] object-contain" />
                </span>
                <span>{item.label}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
