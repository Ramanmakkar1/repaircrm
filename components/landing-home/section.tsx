"use client";

import * as React from "react";

/**
 * The home page's section rhythm: dark 3D bands and clean white ones take
 * turns, and every section opens the same way (a short heading and one
 * sentence) so the strong visual underneath does the talking.
 */
export function Band({
  tone,
  id,
  labelledBy,
  className = "",
  children,
}: {
  tone: "dark" | "light" | "tint";
  id?: string;
  labelledBy: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={labelledBy} data-band={tone} className={`lp-band scroll-mt-20 ${className}`}>
      <div className="lp-container relative">{children}</div>
    </section>
  );
}

export function SectionHead({
  id,
  eyebrow,
  title,
  lede,
  align = "center",
}: {
  id: string;
  eyebrow?: string;
  title: string;
  lede: string;
  align?: "center" | "left";
}) {
  return (
    <Reveal className={align === "center" ? "mx-auto max-w-[680px] text-center" : "max-w-[560px]"}>
      {eyebrow ? <p className="lp-band-eyebrow">{eyebrow}</p> : null}
      <h2 id={id} className="lp-band-title">
        {title}
      </h2>
      <p className="lp-band-lede">{lede}</p>
    </Reveal>
  );
}

/**
 * Fades and lifts its content in as it scrolls into view. Content is visible
 * by default (no JavaScript, reduced motion, search engines); only below-the-
 * fold content that is still waiting gets hidden for its entrance.
 */
export function Reveal({
  as: Tag = "div",
  className = "",
  delay = 0,
  children,
}: {
  as?: "div" | "li" | "figure" | "article";
  className?: string;
  delay?: number;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.reveal = "wait";
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          el.dataset.reveal = "in";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return React.createElement(
    Tag,
    { ref, className: `lp-reveal ${className}`, style: delay ? ({ "--reveal-delay": `${delay}ms` } as React.CSSProperties) : undefined },
    children,
  );
}
