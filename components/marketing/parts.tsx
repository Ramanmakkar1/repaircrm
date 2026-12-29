import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronRight, Plus } from "lucide-react";

import { PHOTOS, type Photo } from "@/components/landing/media";
import { DarkCta } from "@/components/landing/ui";
import { cn } from "@/components/ui/cn";
import type { Crumb, Faq } from "@/lib/seo/schema";

/** Content column width shared by every marketing section. */
const WRAP = "mx-auto w-[calc(100%-2.5rem)] max-w-[1240px]";

/** Visible breadcrumb trail; the BreadcrumbList JSON-LD mirrors it. */
export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  const items = [{ name: "Home", path: "/" }, ...trail];
  return (
    <nav aria-label="Breadcrumb" className={"text-label text-neutral-600"}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.path} className="flex items-center gap-1">
              {last ? (
                <span aria-current="page" className="text-neutral-900">
                  {item.name}
                </span>
              ) : (
                <>
                  <Link
                    href={item.path}
                    className={"inline-flex min-h-11 items-center hover:text-neutral-900 hover:underline"}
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

/** The top of a page: breadcrumbs, the page's single h1, and beside it the lede and actions. */
export function PageHero({ trail, title, lede, children }: { trail: Crumb[]; title: string; lede: ReactNode; children?: ReactNode }) {
  return (
    <section className="site-page-hero" aria-labelledby="page-title">
      <div className={WRAP}>
        <Breadcrumbs trail={trail} />
        <div className="site-page-hero-grid">
          <h1 id="page-title" className="site-page-title">
            {title}
          </h1>
          <div>
            <div className="site-lede">{lede}</div>
            {children ? <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">{children}</div> : null}
          </div>
        </div>
      </div>
    </section>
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
      <p className="w-full text-label text-neutral-600">Free during the beta. No credit card.</p>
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
    <ol className="grid gap-x-12 gap-y-9 md:grid-cols-2">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-5 border-t border-neutral-300 pt-5">
          <span
            aria-hidden="true"
            className="w-7 shrink-0 text-[1.75rem] font-bold leading-none tabular-nums text-(--site-accent-ink)"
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
    <figure className={cn("w-full", phone ? "mx-auto max-w-[300px]" : "")}>
      <div className="overflow-hidden rounded-xl border border-neutral-300 bg-white">
        <Image
          src={shot.src}
          alt={shot.alt}
          width={phone ? 1170 : 2048}
          height={phone ? 2532 : 1536}
          sizes={phone ? "300px" : "(min-width: 1280px) 1240px, 100vw"}
          priority={priority}
          className="h-auto w-full"
        />
      </div>
      <figcaption className="mt-3 text-label leading-relaxed text-neutral-600">{caption}</figcaption>
    </figure>
  );
}

/** A bench photograph at the top of a page (components/landing/media.ts PHOTOS). Wide, so the page's words stay near the top. */
export function PagePhoto({ photo, focus = "50% 50%" }: { photo: Photo; focus?: string }) {
  return (
    <div className={cn(WRAP, "pb-14 sm:pb-20")}>
      <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(min-width: 1280px) 1240px, 100vw" priority className="site-photo" style={{ objectPosition: focus }} />
    </div>
  );
}

/** A plain note for setup requirements and honest limits. */
export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="rounded-lg border border-neutral-300 bg-white p-5 sm:p-6">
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
        <div className="site-faqs lg:col-span-8">
          {faqs.map((faq, i) => (
            <details key={faq.q} open={i === 0} className="group border-b border-neutral-300">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 py-4 text-lead font-medium tracking-tight text-neutral-900 [&::-webkit-details-marker]:hidden">
                <h3 className="min-w-0 flex-1 text-lead font-medium">{faq.q}</h3>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-(--site-accent-ink) transition-transform group-open:rotate-45"
                >
                  <Plus className="h-5 w-5" />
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

/** One line in a list of pages: features, shop types, guides. */
export function PageRow({ href, title, body, meta }: { href: string; title: string; body: ReactNode; meta?: ReactNode }) {
  return (
    <Link href={href} className="site-row group">
      <h3>{title}</h3>
      <span>
        {body}
        {meta ? <small>{meta}</small> : null}
      </span>
      <ArrowRight aria-hidden="true" size={20} />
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
        <ul className="mt-8 border-t border-neutral-300">
          {links.map((link) => (
            <li key={link.href}>
              <PageRow href={link.href} title={link.title} body={link.body} />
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
    <section aria-labelledby="closing-title" className="site-closing">
      <div className="site-closing-words">
        <h2 id="closing-title" className="site-h2 max-w-[22ch]">
          {title}
        </h2>
        <p className="mt-4 max-w-[52ch] text-lead">{body}</p>
        <Link href="/signup" className="site-closing-button">
          Create your shop
        </Link>
        <p className="mt-3 text-body">Free during the beta. No credit card.</p>
      </div>
      <Image src={PHOTOS.handover.src} alt={PHOTOS.handover.alt} width={PHOTOS.handover.width} height={PHOTOS.handover.height} sizes="(min-width: 1024px) 50vw, 100vw" />
    </section>
  );
}

export { WRAP };
