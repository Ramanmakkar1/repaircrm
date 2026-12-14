/**
 * The glossy objects, pre-rendered (Codex image generation) and served as
 * WebP from public/marketing/3d. Width and height are the files' own, so
 * next/image reserves the right box and nothing shifts while they load.
 */
export const OBJECTS = {
  phone: { src: "/marketing/3d/phone.webp", w: 414, h: 640 },
  phoneOpen: { src: "/marketing/3d/phone-open.webp", w: 566, h: 640 },
  laptop: { src: "/marketing/3d/laptop.webp", w: 640, h: 533 },
  controller: { src: "/marketing/3d/controller.webp", w: 640, h: 546 },
  tablet: { src: "/marketing/3d/tablet.webp", w: 640, h: 546 },
  screwdriver: { src: "/marketing/3d/screwdriver.webp", w: 615, h: 640 },
  chip: { src: "/marketing/3d/chip.webp", w: 640, h: 526 },
  battery: { src: "/marketing/3d/battery.webp", w: 640, h: 467 },
  screws: { src: "/marketing/3d/screws.webp", w: 640, h: 577 },
  watch: { src: "/marketing/3d/watch.webp", w: 520, h: 640 },
  tv: { src: "/marketing/3d/tv.webp", w: 640, h: 504 },
  soldering: { src: "/marketing/3d/soldering.webp", w: 627, h: 640 },
  drone: { src: "/marketing/3d/drone.webp", w: 640, h: 389 },
  giftTag: { src: "/marketing/3d/pricing.webp", w: 546, h: 720 },
  toolbox: { src: "/marketing/3d/signup.webp", w: 685, h: 720 },
  mendedPhone: { src: "/marketing/3d/notfound.webp", w: 486, h: 720 },
} as const;

export type ObjectName = keyof typeof OBJECTS;
