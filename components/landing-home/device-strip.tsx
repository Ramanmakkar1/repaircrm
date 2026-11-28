import {
  Cpu,
  Gamepad2,
  Laptop,
  Smartphone,
  Tablet,
  Tv,
} from "lucide-react";

import { DEVICE_CATEGORIES } from "./data";

const ICONS = {
  phones: Smartphone,
  laptops: Laptop,
  tablets: Tablet,
  consoles: Gamepad2,
  tvs: Tv,
  micro: Cpu,
} as const;

export function DeviceStrip() {
  return (
    <section
      aria-labelledby="device-strip-title"
      className="border-y py-10 sm:py-12"
      style={{
        backgroundColor: "var(--lp-surface)",
        borderColor: "var(--lp-border)",
      }}
    >
      <div className="lp-container flex flex-col items-center gap-6 text-center">
        <h2
          id="device-strip-title"
          className="text-[16px] font-bold tracking-[-0.015em] sm:text-[17px]"
          style={{ color: "var(--lp-muted)" }}
        >
          Built for every bench
        </h2>

        <ul className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {DEVICE_CATEGORIES.map((item) => {
            const Icon = ICONS[item.id];
            return (
              <li
                key={item.id}
                className="inline-flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-[14.5px] font-semibold transition-colors duration-150 sm:px-5"
                style={{
                  backgroundColor: "var(--lp-card)",
                  borderColor: "var(--lp-border)",
                  color: "var(--lp-ink)",
                }}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--lp-accent)" }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
