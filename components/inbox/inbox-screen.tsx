import * as React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleCheck, Inbox, MessagesSquare, Search } from "lucide-react";

import { BigPager } from "@/components/customers/big-pager";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { PAGE_TITLE_CLASS } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { emailDriverName, smsDriverName } from "@/lib/comms/config";
import { loadShopZone } from "@/lib/dashboard/shop-zone";
import { db } from "@/lib/db";
import {
  customerOfEnquiry,
  INBOX_PAGE_SIZE,
  loadConversation,
  loadConversations,
  THREAD_STEP,
  threadSize,
} from "@/lib/inbox/data";
import { conversationKey, inboxHref, parseConversationKey, parseInboxView, replyReach } from "@/lib/inbox/messages";
import { locationWhere } from "@/lib/location";
import { requestNow } from "@/lib/now";
import { ConversationList } from "./conversation-list";
import { ConversationView } from "./conversation-view";
import { InboxCountSync, InboxRefresh, InboxSearch } from "./inbox-client";

export type InboxSearchParams = { [key: string]: string | string[] | undefined };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * The Inbox: the conversations, and the open one beside them from 1024px.
 * Below that it is one or the other, and the shell's Back returns to the list
 * with its view and search. /inbox and /inbox/[id] both draw this.
 */
export async function InboxScreen({ searchParams, open }: { searchParams: InboxSearchParams; open?: string }) {
  const user = await requireUser();
  const { shopId, role } = user;
  const key = open === undefined ? null : parseConversationKey(open);
  if (open !== undefined && !key) notFound();

  const view = parseInboxView(one(searchParams.view));
  const q = (one(searchParams.q) ?? "").trim().slice(0, 100);
  const asked = Number.parseInt(one(searchParams.page) ?? "1", 10);
  const page = Number.isFinite(asked) ? Math.min(10_000, Math.max(1, asked)) : 1;
  const size = threadSize(one(searchParams.show));

  const branch = await locationWhere();
  const [list, zone, conversation, savedReplies, newEnquiries] = await Promise.all([
    loadConversations(user, branch, { view, q, page }),
    loadShopZone(shopId),
    key ? loadConversation(user, branch, key, size) : null,
    key?.kind === "customer"
      ? db.cannedResponse.findMany({ where: { shopId }, orderBy: { title: "asc" }, select: { id: true, title: true, body: true } })
      : [],
    // The same number as Home's New enquiries.
    db.lead.count({ where: { shopId, status: "NEW" } }),
  ]);

  const here = { view, q, page: list.page };
  if (key && !conversation) {
    // An enquiry that has since become a customer: follow it there.
    const customerId = key.kind === "enquiry" ? await customerOfEnquiry(shopId, key.id) : null;
    if (customerId) redirect(inboxHref(here, conversationKey({ kind: "customer", id: customerId })));
    notFound();
  }

  const now = requestNow();
  const pageCount = Math.max(1, Math.ceil(list.total / INBOX_PAGE_SIZE));
  const first = (list.page - 1) * INBOX_PAGE_SIZE + 1;
  const Title = conversation ? "p" : "h1";

  return (
    <div className="grid gap-4 lg:h-[calc(100dvh-7.75rem)] lg:min-h-[32rem] lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <InboxRefresh />
      <InboxCountSync count={list.needsReplyCount} />

      <section aria-label="Conversations" className={cn("flex min-h-0 min-w-0 flex-col gap-3", conversation && "max-lg:hidden")}>
        <Title className={PAGE_TITLE_CLASS}>Inbox</Title>
        <InboxSearch query={q} view={view} />
        <FilterTabs
          aria-label="Inbox views"
          tabs={[
            { label: "Needs reply", href: inboxHref({ view: "needs-reply", q }), active: view === "needs-reply", count: list.needsReplyCount },
            { label: "All", href: inboxHref({ view: "all", q }), active: view === "all" },
          ]}
        />

        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-surface lg:overflow-y-auto">
          {list.rows.length > 0 ? (
            <ConversationList rows={list.rows} openKey={conversation?.key ?? null} hrefFor={(id) => inboxHref(here, id)} now={now} zone={zone} />
          ) : (
            <NothingHere view={view} q={q} />
          )}
          {pageCount > 1 ? (
            <div className="border-t border-border p-3">
              <BigPager
                page={list.page}
                pageCount={pageCount}
                previousHref={inboxHref({ ...here, page: list.page - 1 })}
                nextHref={inboxHref({ ...here, page: list.page + 1 })}
                summary={`${first} to ${first + list.rows.length - 1} of ${list.total} conversations`}
              />
            </div>
          ) : null}
        </div>

        {newEnquiries > 0 ? (
          <Link href="/leads?status=NEW" data-touch-control className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 text-[14px] font-medium text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span>New enquiries</span>
            <span className="rf-num font-semibold">{newEnquiries}</span>
          </Link>
        ) : null}
      </section>

      <section
        aria-label="Open conversation"
        className={cn("min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-surface", conversation ? "flex" : "hidden lg:flex lg:items-center lg:justify-center")}
      >
        {conversation ? (
          <ConversationView
            conversation={conversation}
            savedReplies={savedReplies}
            reach={replyReach(conversation, { email: emailDriverName() !== "log", sms: smsDriverName() !== "log" })}
            canSetUp={role === "OWNER"}
            now={now}
            zone={zone}
            earlierHref={conversation.hasEarlier ? inboxHref(here, conversation.key, { show: String(size + THREAD_STEP) }) : null}
          />
        ) : (
          <EmptyState icon={MessagesSquare} title={list.rows.length > 0 ? "Choose a conversation" : "Conversations open here"} hint={list.rows.length > 0 ? "It opens here, and you can reply." : undefined} />
        )}
      </section>
    </div>
  );
}

function NothingHere({ view, q }: { view: "needs-reply" | "all"; q: string }) {
  if (q) {
    return (
      <EmptyState
        icon={Search}
        title={`Nothing found for "${q}"`}
        hint={view === "needs-reply" ? "You are only looking at conversations that need a reply." : "Try a name, a phone number or a repair number."}
        action={
          <Button asChild variant="outline">
            <Link href={view === "needs-reply" ? inboxHref({ view: "all", q }) : "/inbox?view=all"}>{view === "needs-reply" ? "Search all conversations" : "Clear search"}</Link>
          </Button>
        }
      />
    );
  }
  return view === "needs-reply" ? (
    <EmptyState
      icon={CircleCheck}
      title="Nobody is waiting for a reply"
      hint="When a customer answers a text or an email, it shows up here."
      action={<Button asChild variant="outline"><Link href="/inbox?view=all">See all conversations</Link></Button>}
    />
  ) : (
    <EmptyState icon={Inbox} title="No messages yet" hint="Texts and emails between your shop and your customers are kept here." actionLabel="See repairs" actionHref="/tickets" />
  );
}
