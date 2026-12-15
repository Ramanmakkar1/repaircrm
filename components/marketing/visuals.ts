import type { ObjectName } from "@/components/stage/objects";
import type { SceneName } from "@/components/stage/scene";
import type { PhotoName } from "@/components/stage/photos";

/**
 * Which 3D picture stands beside each marketing page's headline (PageHero)
 * and on its card in a list. One place, so a page and its card always match.
 */
export type PageVisual = { object: ObjectName } | { scene: SceneName } | { photo: PhotoName };

export const PAGE_VISUALS = {
  features: { scene: "features" },
  pricing: { object: "giftTag" },
  free: { object: "giftTag" },
  compare: { object: "toolbox" },
  guides: { scene: "bench" },
  contact: { photo: "counter" },
  download: { object: "laptop" },
} satisfies Record<string, PageVisual>;

export const FEATURE_VISUALS: Record<string, PageVisual> = {
  "repair-ticket-management": { scene: "bench" },
  "point-of-sale": { scene: "pickup" },
  "estimates-and-invoices": { scene: "updates" },
  "inventory-management": { scene: "stock" },
  "customer-portal": { scene: "checkin" },
  "ai-assistant": { scene: "assistant" },
  "integrations-and-api": { object: "chip" },
  "phone-diagnostics": { object: "battery" },
  "parts-ordering": { object: "phoneOpen" },
};

export const SOFTWARE_VISUALS: Record<string, PageVisual> = {
  "phone-repair-shop-software": { photo: "phone" },
  "computer-repair-shop-software": { photo: "laptop" },
  "electronics-repair-shop-software": { object: "tv" },
  "game-console-repair-software": { photo: "console" },
};

export const GUIDE_VISUALS: Record<string, PageVisual> = {
  "what-is-repair-shop-software": { scene: "features" },
  "repair-intake-checklist": { scene: "checkin" },
  "how-to-price-repairs": { scene: "stock" },
  "repair-warranty-policy": { object: "mendedPhone" },
  "unclaimed-repairs-policy": { scene: "pickup" },
  "how-much-do-repairs-cost": { object: "screwdriver" },
  "check-iphone-battery-health-and-replaced-parts": { object: "phone" },
  "how-to-start-a-phone-repair-business": { object: "soldering" },
  "repair-work-order-template": { object: "tablet" },
  "repair-invoice-template": { object: "giftTag" },
};

export const COMPARE_VISUAL: PageVisual = { object: "toolbox" };
