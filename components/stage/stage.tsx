"use client";

import "./stage.css";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { cn } from "@/components/ui/cn";
import { OBJECTS, type ObjectName } from "./objects";

export { OBJECTS, type ObjectName };


/**
 * One floating object. `depth` (0-1) is how far it travels with the pointer
 * and the scroll: near things move more. Decorative, so `alt=""`; the words
 * around it carry the meaning.
 */
export function Sprite({
  name,
  className,
  depth = 0.5,
  delay = 0,
  rotate = 0,
  blur = false,
  priority = false,
  sizes = "(min-width: 1024px) 240px, 140px",
}: {
  name: ObjectName;
  /** Position and width (e.g. "left-[4%] top-[12%] w-40"). */
  className: string;
  depth?: number;
  delay?: number;
  rotate?: number;
  /** A soft focus for near-camera objects. */
  blur?: boolean;
  priority?: boolean;
  sizes?: string;
}) {
  const o = OBJECTS[name];
  const style = { "--d": depth, "--delay": `${-delay}s`, "--rot": `${rotate}deg` } as CSSProperties;
  return (
    <div aria-hidden="true" className={cn("rh-sprite", className)} style={style} data-blur={blur ? "true" : undefined}>
      <Image src={o.src} alt="" width={o.w} height={o.h} sizes={sizes} priority={priority} loading={priority ? undefined : "lazy"} draggable={false} />
    </div>
  );
}

/** The floor and horizon line every stage stands on. */
export function StageFloor() {
  return (
    <>
      <div aria-hidden="true" className="rh-stage-horizon" />
      <div aria-hidden="true" className="rh-stage-floor" />
    </>
  );
}

/**
 * Feeds the pointer position (--px, --py, -1…1) and the scroll offset (--sy)
 * to the objects inside, one animation frame at a time. Pointer parallax only
 * on a mouse or pen; reduced motion turns all of it off (stage.css).
 */
export function StageParallax({ className, children, as = "div", ...rest }: {
  className?: string;
  children: ReactNode;
  as?: "div" | "section";
} & Record<`aria-${string}`, string | undefined> & { id?: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const paint = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      el.style.setProperty("--px", px.toFixed(3));
      el.style.setProperty("--py", py.toFixed(3));
      el.style.setProperty("--sy", String(Math.max(0, -rect.top)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = (e.clientY / window.innerHeight) * 2 - 1;
      schedule();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const Tag = as;
  return (
    <Tag ref={ref as never} className={cn("rh-stage", className)} {...rest}>
      {children}
    </Tag>
  );
}
