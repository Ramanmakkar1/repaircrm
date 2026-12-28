import type { Metadata } from "next";

import { InboxScreen, type InboxSearchParams } from "@/components/inbox/inbox-screen";

export const metadata: Metadata = { title: "Conversation · Repairs helper" };
export const dynamic = "force-dynamic";

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<InboxSearchParams>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <InboxScreen searchParams={query} open={id} />;
}
