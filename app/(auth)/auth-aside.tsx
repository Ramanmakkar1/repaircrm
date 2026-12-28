"use client";

import Image from "next/image";
import { useSelectedLayoutSegment } from "next/navigation";
import { Check } from "lucide-react";

import { SHOTS } from "@/components/landing/media";

const BENEFITS = [
  "Check in a repair, track it on the bench and hand it back",
  "Sell at the counter, send invoices and keep stock counts",
  "Customers check their own repair online",
  "Every staff account and location included during the beta",
] as const;

/** The blue half of the screen from 1024px: the app, and for a new shop what it does today. */
export function AuthAside() {
  const isNew = useSelectedLayoutSegment() === "signup";
  const shot = isNew ? SHOTS.newRepair : SHOTS.home;
  return (
    <aside className="auth-aside" aria-label={isNew ? "What your shop can do today" : undefined} aria-hidden={isNew ? undefined : true}>
      {isNew ? (
        <div>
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
      ) : null}
      <Image src={shot.src} alt="" width={2048} height={1536} sizes="900px" priority />
    </aside>
  );
}
