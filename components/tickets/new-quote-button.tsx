"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ICONS } from "@/components/ui/icons";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";

/**
 * "New quote" for this repair, beside Print, Make invoice and Edit in the
 * repair's More menu. Opens the quote builder with the repair and its customer
 * filled in. Hidden when the shop has switched Quotes off.
 */
export function NewQuoteButton({ ticketId }: { ticketId: string }) {
  const shop = useShopProfile();
  if (shop?.profile.enabledModules.quotes_estimates === false) return null;
  return (
    <Button asChild variant="outline">
      <Link href={`/estimates/new?ticketId=${encodeURIComponent(ticketId)}`}>
        <ICONS.estimate aria-hidden />
        New quote
      </Link>
    </Button>
  );
}
