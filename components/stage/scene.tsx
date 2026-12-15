import Image from "next/image";

import { cn } from "@/components/ui/cn";

/**
 * Pre-rendered 3D scenes (Codex image generation, dark stage, 1280x853 WebP
 * in public/marketing/3d). Illustrations, never product screenshots: the app
 * itself is shown with real captures elsewhere.
 */
export const SCENES = {
  checkin: { src: "/marketing/3d/scene-checkin.webp", alt: "A phone with a cracked screen checked in on a counter tray with a repair tag" },
  bench: { src: "/marketing/3d/scene-bench.webp", alt: "An opened phone on a repair mat with tweezers, a screwdriver and a new battery" },
  pickup: { src: "/marketing/3d/scene-pickup.webp", alt: "A card terminal, a payment card and a repaired phone in a bag, ready for pickup" },
  updates: { src: "/marketing/3d/scene-updates.webp", alt: "A phone with message bubbles and a notification bell" },
  assistant: { src: "/marketing/3d/scene-assistant.webp", alt: "A friendly glowing assistant orb with headphones beside a desk microphone" },
  stock: { src: "/marketing/3d/scene-stock.webp", alt: "Parts bins of screens, batteries and cables with stacked boxes and a price tag" },
  features: { src: "/marketing/3d/scene-features.webp", alt: "A tablet showing a repair dashboard, surrounded by a wrench, a bag, a box, a calendar and a chat bubble" },
} as const;

export type SceneName = keyof typeof SCENES;

/**
 * One scene. `card`: framed with rounded corners for a light section.
 * `fade`: edges melt into a dark section. Decorative by default (`alt=""`),
 * because the heading next to it already says what it shows.
 */
export function SceneImage({
  name,
  variant = "card",
  className,
  sizes = "(min-width: 1024px) 400px, (min-width: 768px) 33vw, 100vw",
  describe = false,
  priority = false,
}: {
  name: SceneName;
  variant?: "card" | "fade" | "bare";
  className?: string;
  sizes?: string;
  /** Give it the scene's alt text (when nothing nearby says what it shows). */
  describe?: boolean;
  priority?: boolean;
}) {
  const scene = SCENES[name];
  return (
    <div className={cn(variant === "card" && "rh-scene-card", variant === "fade" && "rh-scene-fade", className)}>
      <Image
        src={scene.src}
        alt={describe ? scene.alt : ""}
        width={1280}
        height={853}
        sizes={sizes}
        priority={priority}
        className="block h-auto w-full"
      />
    </div>
  );
}
