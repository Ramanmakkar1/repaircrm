import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge has to know the app's own type scale (globals.css `--text-*`):
 * without this it reads `text-label` or `text-body` as a text COLOUR and drops
 * a button's `text-accent-foreground` when both are on one element.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "label", "body", "lead", "heading", "title", "display"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
