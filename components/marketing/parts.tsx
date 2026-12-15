import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronRight, Plus } from "lucide-react";

import { DarkCta } from "@/components/landing/ui";
import { SCENES, SceneImage } from "@/components/stage/scene";
import { PHOTOS } from "@/components/stage/photos";
import { OBJECTS } from "@/components/stage/objects";
import { Sprite, StageFloor, StageParallax } from "@/components/stage/stage";
import { cn } from "@/components/ui/cn";
import type { PageVisual } from "./visuals";
import type { Crumb, Faq } from "@/lib/seo/schema";

/** Content column width shared by every marketing section. */
const WRAP = "mx-auto w-full max-w-[1184px] px-5 sm:px-8";

/** Visible breadcrumb trail; the BreadcrumbList JSON-LD mirrors it. */
export function Breadcrumbs({ trail, tone = "light" }: { trail: Crumb[]; tone?: "light" | "stage" }) {
  const items = [{ name: "Home", path: "/" }, ...trail];
  const stage = tone === "stage";
  return (
    <nav aria-label="Breadcrumb" className={cn("text-label", stage ? "text-[#a8b4c7]" : "text-neutral-600")}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.path} className="flex items-center gap-1">
              {last ? (
                <span aria-current="page" className={stage ? "text-white" : "text-neutral-900"}>
                  {item.name}
                </span>
              ) : (
                <>
                  <Link
                    href={item.path}
                    className={cn("inline-flex min-h-11 min-w-11 items-center hover:underline", stage ? "hover:text-white" : "hover:text-neutral-900")}
                  >
                    {item.name}
                  </Link>
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The big 3D picture beside a page's headline: a floating object or a scene melting into the stage. */
function HeroVisual({ visual }: { visual: PageVisual }) {
  if ("photo" in visual) {
    const photo = PHOTOS[visual.photo];
    return (
      <div className="site-hero-photo mx-auto w-full max-w-[420px] overflow-hidden rounded-[20px] lg:max-w-none">
        <Image src={photo.src} alt={photo.alt} width={photo.w} height={photo.h} priority sizes="(min-width: 1024px) 520px, 420px" className="block h-auto w-full" />
      </div>
    );
  }
  if ("scene" in visual) {
    return (
      <SceneImage
        name={visual.scene}
        variant="fade"
        priority
        className="mx-auto w-full max-w-[300px] sm:max-w-[420px] lg:max-w-none"
        sizes="(min-width: 1024px) 520px, 420px"
      />
    );
  }
  return (
    // From sm only: on a phone PageHero draws a small copy beside the eyebrow
    // instead, so the page's first real content (the $0 plan on Pricing) is
    // not pushed a screen down by a decoration.
    <div className="relative mx-auto hidden aspect-[5/4] w-full max-w-[300px] sm:block lg:max-w-[380px]">
      <Sprite name={visual.object} priority depth={0.6} className="inset-x-[12%] top-[2%] w-[76%]" sizes="(min-width: 1024px) 300px, 240px" />
    </div>
  );
}

/**
 * The top of a page, on the 3D stage: breadcrumbs, the page's single h1, its
 * lede and actions on the left, the page's own 3D picture on the right (under
 * the words on a phone), so no half of the first screen is left empty.
 */
export function PageHero({
  trail,
  eyebrow,
  title,
  lede,
  children,
  visual = { object: "toolbox" },
}: {
  trail: Crumb[];
  eyebrow: string;
  title: string;
  lede: ReactNode;
  children?: ReactNode;
  visual?: PageVisual;
}) {
  return (
    <StageParallax as="section" className="site-page-hero" aria-labelledby="page-title">
      <StageFloor />
      <Sprite name="screws" depth={0.45} delay={2} className="hidden lg:block lg:bottom-[10%] lg:right-[3%] lg:w-[54px]" sizes="54px" />
      <div className={cn(WRAP, "relative z-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12")}>
        <div className="min-w-0">
          <Breadcrumbs trail={trail} tone="stage" />
          <div className="mt-6 flex items-end justify-between gap-4">
            <p className="text-label font-semibold uppercase tracking-[0.08em] text-[#93c5fd]">{eyebrow}</p>
            {"object" in visual ? (
              <span aria-hidden className="relative -my-3 block aspect-[5/4] w-[88px] shrink-0 sm:hidden">
                <Sprite name={visual.object} priority depth={0.6} className="inset-x-[8%] top-0 w-[84%]" sizes="88px" />
              </span>
            ) : null}
          </div>
          <h1
            id="page-title"
            className="site-page-title rh-stage-title mt-3 max-w-[22ch] text-[clamp(2.1rem,4.6vw,3.6rem)] leading-[1.06]"
          >
            {title}
          </h1>
          <div className="site-lede rh-stage-lede mt-5 max-w-[60ch]">{lede}</div>
          {children ? <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">{children}</div> : null}
        </div>
        <HeroVisual visual={visual} />
      </div>
    </StageParallax>
  );
}

/** Primary and secondary calls to action used under a hero. */
export function HeroActions({ secondary }: { secondary?: { href: string; label: string } }) {
  return (
    <>
      <DarkCta href="/signup">Start free</DarkCta>
      {secondary ? (
        <Link href={secondary.href} className="site-text-link">
          {secondary.label} <ArrowRight size={17} aria-hidden="true" />
        </Link>
      ) : null}
      <p className="w-full text-label text-neutral-600">Free during early access. No credit card.</p>
    </>
  );
}

/** A content band. Alternate `tray` and white to keep the home page rhythm. */
export function Band({
  id,
  title,
  intro,
  tone = "white",
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  tone?: "white" | "tray";
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("py-14 sm:py-20", tone === "tray" ? "bg-(--site-tray)" : "bg-white")}
    >
      <div className={WRAP}>
        <h2 id={`${id}-title`} className="site-h2 max-w-[24ch]">
          {title}
        </h2>
        {intro ? <div className="site-lede mt-4 max-w-[64ch]">{intro}</div> : null}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** Two-column list of titled points, each a real thing the product does. */
export function PointGrid({ points }: { points: readonly { title: string; body: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
      {points.map((point) => (
        <div key={point.title} className="border-t border-neutral-200 pt-5">
          <dt className="text-lead font-semibold tracking-tight text-neutral-900">{point.title}</dt>
          <dd className="mt-2 text-body leading-relaxed text-neutral-700">{point.body}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Numbered workflow steps. */
export function Steps({ steps }: { steps: readonly { title: string; body: ReactNode }[] }) {
  return (
    <ol className="grid gap-6 md:grid-cols-2">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-4 rounded-2xl bg-white p-5 sm:p-6">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--site-tray) text-body font-semibold text-(--site-accent-ink)"
          >
            {i + 1}
          </span>
          <div>
            <h3 className="text-lead font-semibold tracking-tight text-neutral-900">{step.title}</h3>
            <p className="mt-1.5 text-body leading-relaxed text-neutral-700">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export type ShotData = { src: string; alt: string };

/**
 * A screenshot from the running app (fictional demo shop data), with a
 * caption saying what it shows. Phone captures are tall, so they get a
 * narrower frame.
 */
export function Shot({
  shot,
  caption,
  phone = false,
  priority = false,
}: {
  shot: ShotData;
  caption: string;
  phone?: boolean;
  priority?: boolean;
}) {
  return (
    <figure className={cn("w-full", phone ? "mx-auto max-w-[300px]" : "max-w-[880px]")}>
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <Image
          src={shot.src}
          alt={shot.alt}
          width={phone ? 1170 : 2048}
          height={phone ? 2532 : 1536}
          sizes={phone ? "300px" : "(min-width: 960px) 880px, 100vw"}
          priority={priority}
          className="h-auto w-full"
        />
      </div>
      <figcaption className="mt-3 text-label leading-relaxed text-neutral-600">{caption}</figcaption>
    </figure>
  );
}

/** A plain note for setup requirements and honest limits. */
export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
      <p className="text-body font-semibold text-neutral-900">{title}</p>
      <div className="mt-2 text-body leading-relaxed text-neutral-700">{children}</div>
    </aside>
  );
}

/** Visible FAQ. Pair it with faqSchema(faqs) only on the same page. */
export function FaqSection({ faqs, title = "Common questions" }: { faqs: readonly Faq[]; title?: string }) {
  return (
    <section aria-labelledby="faq-title" className="bg-(--site-tray) py-14 sm:py-20">
      <div className={cn(WRAP, "grid gap-10 lg:grid-cols-12 lg:gap-14")}>
        <h2 id="faq-title" className="site-h2 lg:col-span-4">
          {title}
        </h2>
        <div className="space-y-2 lg:col-span-8">
          {faqs.map((faq, i) => (
            <details key={faq.q} open={i === 0} className="group rounded-2xl bg-white px-5 sm:px-6">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 py-4 text-lead font-medium tracking-tight text-neutral-900 [&::-webkit-details-marker]:hidden">
                <h3 className="min-w-0 flex-1 text-lead font-medium">{faq.q}</h3>
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--site-tray) text-neutral-900 transition-transform group-open:rotate-45"
                >
                  <Plus className="h-4 w-4" />
                </span>
              </summary>
              <p className="max-w-2xl pb-5 text-body leading-relaxed text-neutral-700">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The small 3D picture on a list card: an object on a dark tile, or a cropped scene. */
function CardArt({ visual }: { visual: PageVisual }) {
  if ("photo" in visual) {
    return (
      <span className="relative block size-20 shrink-0 overflow-hidden rounded-xl bg-[#0b1120] sm:size-24">
        <Image src={PHOTOS[visual.photo].src} alt="" fill sizes="96px" className="object-cover" />
      </span>
    );
  }
  if ("scene" in visual) {
    const scene = SCENES[visual.scene];
    return (
      <span className="relative block size-20 shrink-0 overflow-hidden rounded-xl bg-[#0b1120] sm:size-24">
        <Image src={scene.src} alt="" fill sizes="96px" className="object-cover" />
      </span>
    );
  }
  const o = OBJECTS[visual.object];
  return (
    <span className="relative flex size-20 shrink-0 items-center justify-center rounded-xl bg-[radial-gradient(60%_70%_at_50%_60%,rgb(37_99_235/0.35),transparent_70%),#0b1120] sm:size-24">
      <Image src={o.src} alt="" width={o.w} height={o.h} sizes="96px" className="h-[72%] w-auto max-w-[80%] object-contain" />
    </span>
  );
}

/** A link card with its page's 3D picture: features, shop types, guides. */
export function PictureCard({
  href,
  title,
  body,
  visual,
  meta,
}: {
  href: string;
  title: string;
  body: ReactNode;
  visual?: PageVisual;
  meta?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex h-full items-start gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition-[box-shadow,border-color] hover:border-neutral-300 hover:shadow-md sm:gap-5 sm:p-5"
    >
      {visual ? <CardArt visual={visual} /> : null}
      <span className="block min-w-0">
        <h3 className="flex items-center gap-2 text-[18px] font-semibold tracking-tight text-neutral-900">
          {title}
          <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </h3>
        <span className="mt-1.5 block text-[15px] leading-relaxed text-neutral-700">{body}</span>
        {meta ? <span className="mt-2 block text-[13px] text-neutral-600">{meta}</span> : null}
      </span>
    </Link>
  );
}

export type RelatedLink = { href: string; title: string; body: string };

/** Descriptive internal links to neighbouring pages. */
export function Related({ links, title = "Keep reading" }: { links: readonly RelatedLink[]; title?: string }) {
  return (
    <section aria-labelledby="related-title" className="bg-white py-14 sm:py-20">
      <div className={WRAP}>
        <h2 id="related-title" className="site-h2">
          {title}
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="group flex h-full flex-col rounded-2xl border border-neutral-200 p-5 transition-colors hover:border-neutral-400"
              >
                <span className="flex items-center gap-2 text-lead font-semibold tracking-tight text-neutral-900">
                  {link.title}
                  <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-2 text-body leading-relaxed text-neutral-700">{link.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Closing call to action. */
export function ClosingCta({ title, body }: { title: string; body: string }) {
  return (
    <StageParallax as="section" aria-labelledby="closing-title" className="site-stage-cta py-16 text-center sm:py-24">
      <StageFloor />
      <Sprite name="screwdriver" depth={0.5} rotate={-20} className="left-[-20px] top-[14%] w-[72px] sm:left-[6%] sm:w-[104px]" sizes="104px" />
      <Sprite name="phoneOpen" depth={0.6} delay={2} rotate={10} className="bottom-[-8px] right-[-14px] w-[84px] sm:bottom-[12%] sm:right-[7%] sm:w-[128px]" sizes="128px" />
      <div className={cn(WRAP, "relative z-10")}>
        <h2 id="closing-title" className="site-h2 rh-stage-title mx-auto max-w-3xl">
          {title}
        </h2>
        <p className="site-lede rh-stage-lede mx-auto mt-5 max-w-xl">{body}</p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <DarkCta href="/signup">Create your shop</DarkCta>
          <p className="text-label text-[#a8b4c7]">Free during early access · No credit card</p>
        </div>
      </div>
    </StageParallax>
  );
}

export { WRAP };
