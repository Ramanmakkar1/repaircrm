import type { Metadata } from "next";
import { DemoPickerClient } from "@/components/demo/demo-picker-client";

export const metadata: Metadata = {
  title: "Try Live Demo · Repairs helper",
  description:
    "Pick your repair shop type and explore an interactive iPad sandbox with a 5-step guided tour — zero signup and zero database writes.",
};

export const dynamic = "force-dynamic";

export default async function DemoPickerPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const params = await searchParams;
  return <DemoPickerClient initialShopType={params.type} />;
}
