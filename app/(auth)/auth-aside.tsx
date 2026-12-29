"use client";

import Image from "next/image";
import { useSelectedLayoutSegment } from "next/navigation";
import { Check } from "lucide-react";

import { PHOTOS } from "@/components/landing/media";

const BENEFITS = [
  "Check in a repair, track it on the bench and hand it back",
  "Sell at the counter, send invoices and keep stock counts",
  "Customers check their own repair online",
  "Every staff account and location included during the beta",
] as const;

/**
 * The other half of the screen from 1024px: the same shop as the website's
 * photographs. Signing in shows a repair about to be handed back; creating a
 * shop says what it does today.
 */
export function AuthAside() {
  const isNew = useSelectedLayoutSegment() === "signup";
  const photo = isNew ? PHOTOS.owner : PHOTOS.frontDesk;
  return (
    <aside className="auth-aside" data-new={isNew || undefined} aria-label={isNew ? "What your shop can do today" : undefined} aria-hidden={isNew ? undefined : true}>
      <Image src={photo.src} alt="" width={photo.width} height={photo.height} sizes="(min-width: 1024px) 58vw, 1px" priority />
      {isNew ? (
        <div className="auth-aside-words">
          <h2>What your shop can do today</h2>
          <ul>
            {BENEFITS.map((line) => (
              <li key={line}>
                <Check aria-hidden size={20} strokeWidth={2.6} />
                {line}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="auth-aside-ticket">
          <strong>#1001 iPhone 14 Pro</strong>
          <span>Cracked screen</span>
          <em>
            <Check size={16} strokeWidth={3} /> Ready for pickup
          </em>
        </div>
      )}
    </aside>
  );
}
