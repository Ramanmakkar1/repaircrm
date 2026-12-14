import Image from "next/image";
import { deviceArt } from "@/components/counter/home-art";
import { Package, Settings2, Wrench } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { InitialsVisual } from "@/components/ui/record-card";
import { deviceImageSource, productImageSource } from "@/lib/inventory/product-images";
import type { DeviceRef, NeedsYouVisual } from "@/lib/dashboard/logic";

/**
 * Small pictures for the overview. Server components with no client code: the
 * overview draws a dozen of them, and the repair card's DeviceVisual (a client
 * component that swaps pictures on error) is more than a thumbnail needs.
 *
 * Every picture is decorative (the words next to it say what it is). A device
 * family's photo and a product's photo both sit on the light photo frame
 * (globals.css, `.rf-photo-frame`), the same in Light and Dark.
 */

const FRAME = "rf-photo-frame relative block shrink-0 overflow-hidden rounded-xl border border-border";

/** The picture of a device family (phone, laptop, console...), never an exact model. */
export function DeviceThumb({ device, className }: { device: DeviceRef | null; className?: string }) {
  const source = device ? deviceImageSource([device.type, device.make, device.model].filter(Boolean).join(" ")) : null;
  if (!source) {
    return (
      <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground", className ?? "size-14")}>
        <Wrench className="size-1/2" strokeWidth={1.7} />
      </span>
    );
  }
  return (
    <span aria-hidden className={cn(FRAME, className ?? "size-14")}>
      <Image src={deviceArt(source.src) ?? source.src} alt="" fill sizes="64px" className="object-contain p-1" />
    </span>
  );
}

/** A product's own photo, else its catalog picture, else a plain box. Shown on white. */
export function ProductThumb({
  name,
  category,
  catalogImage,
  imageUrl,
  className,
}: {
  name: string;
  category?: string | null;
  catalogImage?: string | null;
  imageUrl?: string | null;
  className?: string;
}) {
  const source = productImageSource({ name, category, catalogImage, imageUrl });
  // No picture: work gets a spanner, parts a cog, everything else a box (the same placeholders as the Stock list).
  const Fallback = source.kind === "service" ? Wrench : ["part", "display", "port"].includes(source.kind) ? Settings2 : Package;
  return (
    <span aria-hidden className={cn(FRAME, !source.src && "!bg-surface-hover", className ?? "size-14")}>
      {source.src ? (
        // A product photo lives behind the session (/files/...), which the image optimiser cannot read.
        <Image src={source.src} alt="" fill sizes="64px" unoptimized={source.src.startsWith("/files/")} className="object-contain p-1" />
      ) : (
        <span className="flex size-full items-center justify-center text-muted-foreground">
          <Fallback className="size-1/2" strokeWidth={1.5} />
        </span>
      )}
    </span>
  );
}

/**
 * The picture on a "needs you" row: a device, a product, or a person's initials.
 * 56px unless `className` sets another size (the overview's compact rows use 44px).
 */
export function RowVisual({ visual, className }: { visual: NeedsYouVisual; className?: string }) {
  if (visual.kind === "device") return <DeviceThumb device={visual.device} className={className} />;
  if (visual.kind === "product") {
    return <ProductThumb name={visual.name} category={visual.category} catalogImage={visual.catalogImage} imageUrl={visual.imageUrl} className={className} />;
  }
  return <InitialsVisual name={visual.name} className={className ? cn("text-[15px] text-foreground", className) : "size-14 text-lg text-foreground sm:size-14 sm:text-lg"} />;
}
