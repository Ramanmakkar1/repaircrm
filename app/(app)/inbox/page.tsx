import type { Metadata } from "next";

import { InboxScreen, type InboxSearchParams } from "@/components/inbox/inbox-screen";

export const metadata: Metadata = { title: "Inbox · Repairs helper" };
export const dynamic = "force-dynamic";

export default async function InboxPage({ searchParams }: { searchParams: Promise<InboxSearchParams> }) {
  return <InboxScreen searchParams={await searchParams} />;
}
