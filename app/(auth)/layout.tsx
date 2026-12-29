import "@/components/landing/frame.css";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import Link from "next/link";

import { RepairPilotWordmark } from "@/components/brand/repairpilot";
import { BrandMark } from "@/components/landing/brand";
import { PUBLIC_SCOPE } from "@/components/public/scope";
import { isOwnAppUserAgent } from "@/lib/native-app";

import { AuthAside } from "./auth-aside";

/**
 * The sign-in family (sign in, create a shop, email code, forgot / reset /
 * change password, two-step code). One job per screen: the brand, the form and
 * the legal links, with the app itself beside them on a wide window. No website
 * menu or footer; the brand is the way back to the website, except inside the
 * phone and desktop apps, which have no website to go back to.
 */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const inApp = isOwnAppUserAgent((await headers()).get("user-agent"));
  const brand = (
    <>
      <BrandMark priority className="size-10" />
      <RepairPilotWordmark className="text-xl" />
    </>
  );
  return (
    <div id="top" className={`${PUBLIC_SCOPE} auth bg-background text-foreground`}>
      <a href="#main" className="public-skip">
        Skip to content
      </a>
      <div className="auth-side">
        <header>
          {inApp ? (
            <div className="auth-brand">{brand}</div>
          ) : (
            <Link href="/" aria-label="Repairs helper home" className="auth-brand">
              {brand}
            </Link>
          )}
        </header>
        <main id="main">{children}</main>
        <footer>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          {inApp ? <Link href="/delete-account">Delete your account</Link> : <Link href="/contact">Help</Link>}
        </footer>
      </div>
      <AuthAside />
    </div>
  );
}
