import "./footer.css";

import Link from "next/link";
import { ArrowRight, ArrowUp } from "lucide-react";
import { RepairPilotWordmark } from "@/components/brand/repairpilot";
import { BrandMark } from "./brand";
import { SUPPORT_EMAIL } from "./trust";

/**
 * The one website footer, under the home page, every marketing page, the
 * sign-in family, the legal pages and the 404. Hrefs are root-relative
 * ("/#faq" for home-page sections) so it can sit on any public page; every
 * "/#…" target is a section id on the home page.
 */
export const FOOTER_GROUPS = [
  { title: "Product", links: [
    { label: "Features", href: "/features" },
    { label: "Pricing", href: "/pricing" },
    { label: "Live demo", href: "/demo" },
    { label: "Phone diagnostics", href: "/features/phone-diagnostics" },
    { label: "Parts ordering", href: "/features/parts-ordering" },
    { label: "Download", href: "/download" },
    { label: "Repair workflow", href: "/#explorer" },
    { label: "Customer updates", href: "/#customer-screens" },
    { label: "The shop helper", href: "/#assistant" },
    { label: "Common questions", href: "/#faq" },
  ] },
  { title: "Repair shops", links: [
    { label: "Phone repair shops", href: "/software/phone-repair-shop-software" },
    { label: "Computer repair shops", href: "/software/computer-repair-shop-software" },
    { label: "Electronics repair shops", href: "/software/electronics-repair-shop-software" },
    { label: "Game console repair", href: "/software/game-console-repair-software" },
    { label: "Free repair shop software", href: "/free-repair-shop-software" },
  ] },
  { title: "Company", links: [
    { label: "Contact", href: "/contact" },
    { label: "Compare repair software", href: "/compare" },
    { label: "Guides", href: "/guides" },
    { label: "Free work order template", href: "/guides/repair-work-order-template" },
    { label: "Report an issue or idea", href: "/feedback" },
    { label: "Email support", href: `mailto:${SUPPORT_EMAIL}` },
  ] },
  { title: "Account", links: [
    { label: "Start free", href: "/signup" },
    { label: "Sign in", href: "/login" },
    { label: "Check your repair", href: "/portal" },
    { label: "Privacy policy", href: "/privacy" },
    { label: "Terms of service", href: "/terms" },
    // Reachable signed out, from inside the iOS / Android app too (App Store
    // 5.1.1(v), Google Play account-deletion policy).
    { label: "Delete your account", href: "/delete-account" },
  ] },
] as const;

/** Dynamic route: the server supplies the current copyright year. */
export function SiteFooter({ year = new Date().getFullYear() }: { year?: number }) {
  return (
    <footer className="rh-footer">
      <div className="rh-footer-inner site-wrap">
        <div className="rh-footer-top">
          <div className="rh-footer-brand">
            <Link href="/" className="rh-footer-logo" aria-label="Repairs helper home">
              <BrandMark className="size-11" />
              <RepairPilotWordmark className="text-xl" accentClassName="rh-footer-accent" />
            </Link>
            <p className="rh-footer-tagline">Less admin. More time for the next repair.</p>
            <p className="rh-footer-about">
              Repair tickets, counter sales and stock for independent phone, computer and device repair shops.
              Built by Town Media Labs in Edmonton, Alberta, Canada.
            </p>
            <Link href="/signup" className="rh-footer-cta">
              Start free <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="rh-footer-links">
            {FOOTER_GROUPS.map((group) => (
              <nav key={group.title} aria-label={`Footer ${group.title.toLowerCase()}`}>
                <h2>{group.title}</h2>
                <ul>
                  {group.links.map((link) => (
                    <li key={link.label}>
                      {link.href.includes("#") || link.href.startsWith("mailto:") ? (
                        <a href={link.href}>{link.label}</a>
                      ) : (
                        <Link href={link.href}>{link.label}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="rh-footer-bottom">
          <span>© {year} Repairs helper · Town Media Labs, Edmonton, Alberta</span>
          <span>Free during the beta. No credit card needed.</span>
          <span>
            Website design by{" "}
            <a href="https://kiwitechlabs.com" target="_blank" rel="noopener noreferrer">
              kiwitechlabs.com<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </span>
          <a href="#top" className="rh-footer-top-link">
            Back to top <ArrowUp size={15} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
