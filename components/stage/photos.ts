/**
 * Photographs of technicians at work, generated with Codex for the marketing
 * pages only (the app itself uses the 3D set, never photos). Devices are
 * generic, with no brand marks. Width and height are the files' own.
 */
export const PHOTOS = {
  laptop: { src: "/marketing/photos/tech-laptop.webp", w: 1536, h: 1024, alt: "A technician replacing a part inside an opened laptop at a repair bench, wearing an anti-static wrist strap." },
  phone: { src: "/marketing/photos/tech-phone.webp", w: 1536, h: 1024, alt: "A technician working on an opened smartphone under a stereo microscope with fine tweezers." },
  console: { src: "/marketing/photos/tech-console.webp", w: 1536, h: 1024, alt: "A technician cleaning the cooling fan of an opened game console on a repair mat." },
  counter: { src: "/marketing/photos/counter-handover.webp", w: 1536, h: 1024, alt: "A customer handing a phone with a cracked screen to a smiling technician across the repair shop counter." },
} as const;

export type PhotoName = keyof typeof PHOTOS;
