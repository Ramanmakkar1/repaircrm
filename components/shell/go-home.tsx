"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { tillHomeHref } from "./rail-items";

/** Sends the counter to its home (see app/(app)/counter/page.tsx) once the shop's setup is known. */
export function GoHome({ role }: { role: string }) {
  const router = useRouter();
  const shop = useShopProfile();
  const hydrated = shop?.hydrated ?? true;
  const href = tillHomeHref(role, shop?.profile.enabledModules);
  React.useEffect(() => {
    if (hydrated) router.replace(href);
  }, [hydrated, href, router]);
  return <div role="status" aria-label="Opening the counter" className="min-h-[50vh]" />;
}
