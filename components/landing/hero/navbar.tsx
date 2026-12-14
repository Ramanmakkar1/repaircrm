"use client";

import "./navbar.css";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Menu, X } from "lucide-react";

import { RepairPilotWordmark } from "@/components/brand/repairpilot";
import { BrandMark } from "../brand";

/**
 * The one website header: the home page, every marketing page, sign in,
 * create a shop, the legal pages and the 404 all draw this bar, so the links
 * never change under a visitor's cursor. Kept as data so tests (and the
 * footer) can read them. Hrefs are root-relative so the bar works anywhere.
 */
export const NAV_ITEMS = [
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Live demo", href: "/demo" },
  { label: "Compare", href: "/compare" },
  { label: "Guides", href: "/guides" },
  { label: "Contact", href: "/contact" },
] as const;
export const SIGN_IN_HREF = "/login";
export const SIGN_UP_HREF = "/signup";

/**
 * `stage`: the page opens on a dark 3D stage (home, marketing heroes, 404), so
 * the bar starts transparent with light words and turns into dark glass once
 * the page scrolls. `light`: a white glass bar for light pages (sign in).
 * Same links, same buttons, same order either way.
 */
export type NavTone = "stage" | "light";

function NavLink({
  href,
  className,
  onClick,
  current,
  children,
}: {
  href: string;
  className: string;
  onClick?: () => void;
  current?: boolean;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={className} onClick={onClick} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
}

/**
 * Responsive brand navigation, sticky at the top of the page. Under `lg` the
 * links collapse into a menu button that opens a panel under the bar; it
 * closes on a link click, on Escape (focus returns to the button) and on a
 * click outside. Sign in and Start free stay visible at every width.
 */
export function Navbar({ tone = "light", actions }: { tone?: NavTone; actions?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const path = usePathname() ?? "";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);
  const isCurrent = (href: string) => path === href || path.startsWith(`${href}/`);
  // The forced password change is reached signed in: no website doors there.
  const quiet = path.startsWith("/change-password");
  const onLogin = path === SIGN_IN_HREF || path.startsWith(`${SIGN_IN_HREF}/`);
  const onSignup = path === SIGN_UP_HREF;

  return (
    <div
      className="site-nav-bar sticky top-0 z-40 flex justify-center px-3 sm:px-5"
      data-tone={tone}
      data-scrolled={scrolled || open ? "true" : "false"}
    >
      <nav ref={wrapRef} aria-label="Main" className="site-navbar relative flex w-full max-w-[1240px] items-center gap-2 py-2.5">
        <Link href="/" aria-label="Repairs helper home" className="site-nav-brand flex h-11 shrink-0 items-center gap-2 rounded-xl">
          <BrandMark priority className="h-9 w-9 sm:h-10 sm:w-10" />
          <RepairPilotWordmark className="text-lg" accentClassName="site-nav-wordmark-accent" />
        </Link>

        <ul className="hidden items-center gap-1 pl-8 lg:flex xl:pl-12">
          {NAV_ITEMS.map((link) => (
            <li key={link.label}>
              <NavLink href={link.href} current={isCurrent(link.href)} className="site-nav-link">
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        {quiet ? null : (
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {/* A signed-in visitor (feedback) gets a way back to their shop here instead. */}
            {actions !== undefined ? actions : null}
            {/* Visible at every width: returning shops should not have to open a menu to sign in. */}
            {actions !== undefined || onLogin ? null : (
              <Link href={SIGN_IN_HREF} className="site-nav-signin">
                Sign in
              </Link>
            )}
            {actions !== undefined || onSignup ? null : (
              <Link href={SIGN_UP_HREF} className="site-nav-cta">
                Start free
                <ArrowRight aria-hidden="true" className="site-nav-cta-icon h-4 w-4" />
              </Link>
            )}
            <button
              ref={buttonRef}
              type="button"
              aria-label="Menu"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((v) => !v)}
              className="site-nav-menu flex h-11 w-11 items-center justify-center rounded-xl lg:hidden"
            >
              {open ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
            </button>
          </div>
        )}

        <div id={panelId} hidden={!open} className="site-nav-panel absolute left-0 right-0 top-full z-20 mt-1 rounded-2xl p-2 lg:hidden">
          <ul className="flex flex-col gap-0.5">
            {NAV_ITEMS.map((link) => (
              <li key={link.label}>
                <NavLink href={link.href} onClick={close} current={isCurrent(link.href)} className="site-nav-panel-link">
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </div>
  );
}
