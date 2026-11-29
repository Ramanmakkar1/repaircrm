import type { Metadata } from "next";

import { DemoExperience } from "@/components/demo/demo-experience";
import { isShopTypeId } from "@/lib/shop-profile-ui";

export const metadata: Metadata = {
  title: "Try the live demo · Repairs helper",
  description:
    "Take one repair from drop-off to pickup in about a minute: check it in, get the quote approved by text, fix it and get paid. No signup, nothing saved.",
};

export const dynamic = "force-dynamic";

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  return <DemoExperience initialShopType={isShopTypeId(type) ? type : null} />;
}
