import * as React from "react";
import Link from "next/link";
import { Check, Mail, Phone, TriangleAlert } from "lucide-react";

import { telHref } from "@/components/customers/customer-facts";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ICONS } from "@/components/ui/icons";
import { StatusPill } from "@/components/ui/badge";
import type { Conversation } from "@/lib/inbox/data";
import type { InboxMessage, Reach } from "@/lib/inbox/messages";
import { formatInZone, sameZonedYear } from "@/lib/shop-time";
import { needsReplyWords } from "./conversation-list";
import { ScrollToLatest } from "./inbox-client";
import { ReplyForm, type SavedReply } from "./reply-form";

/** Subjects the app writes itself; they say nothing the bubble does not. */
const STOCK_SUBJECT = /^(Update on repair #\d+|Message from the customer|Request from the customer portal|Reply on ticket #\d+)$/;

/**
 * One conversation: who it is, every message oldest to newest, and the reply
 * box. Message text is always a plain string in the page (React escapes it);
 * nothing here may ever render a message as HTML.
 */
export function ConversationView({
  conversation,
  savedReplies,
  reach,
  canSetUp,
  now,
  zone,
  earlierHref,
}: {
  conversation: Conversation;
  savedReplies: SavedReply[];
  reach: Reach;
  canSetUp: boolean;
  now: number;
  zone: string;
  earlierHref: string | null;
}) {
  const { kind, id, name, phone, email, messages, repairs } = conversation;
  const waiting = repairs.filter((repair) => repair.needsReply).length;
  // The repairs waiting for an answer, or the one a reply would go on. The rest are on the customer's page.
  const linked = repairs.slice(0, Math.min(3, Math.max(1, waiting)));

  return (
    <>
      <header className="flex flex-col gap-3 border-b border-border p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className="min-w-0 text-[19px] font-bold leading-tight tracking-tight text-foreground [overflow-wrap:anywhere]">{name}</h1>
          {waiting > 0 ? <StatusPill tone="active" label={needsReplyWords(waiting)} /> : null}
          {conversation.enquiry ? <StatusPill tone="neutral" label={`${conversation.enquiry} enquiry`} /> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {linked.map((repair) => (
            <Button key={repair.id} asChild variant="outline">
              <Link href={`/tickets/${repair.id}`}><ICONS.ticket aria-hidden />Repair #{repair.number}</Link>
            </Button>
          ))}
          {kind === "customer" ? (
            <Button asChild variant="outline"><Link href={`/customers/${id}`}><ICONS.customer aria-hidden />Customer</Link></Button>
          ) : null}
          {phone ? (
            <Button asChild variant="outline"><a href={telHref(phone)} aria-label={`Call ${name}`}><Phone aria-hidden />Call</a></Button>
          ) : null}
        </div>
      </header>

      <div data-thread tabIndex={0} role="region" aria-label={`Messages with ${name}`} className="flex min-h-0 flex-1 flex-col gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:overflow-y-auto">
        {earlierHref ? (
          <Button asChild variant="outline" className="self-center"><Link href={earlierHref} scroll={false}>Show earlier messages</Link></Button>
        ) : null}
        {messages.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-muted-foreground">No messages kept here. Open the repair to see its history.</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                customer={name}
                repairNumber={repairs.length > 1 ? repairs.find((repair) => repair.id === message.ticketId)?.number : undefined}
                now={now}
                zone={zone}
              />
            ))}
          </ol>
        )}
        <ScrollToLatest last={`${conversation.key}:${messages.at(-1)?.id ?? ""}`} />
      </div>

      {repairs.length > 0 ? (
        // Keyed by person, so a half-written reply never follows you to somebody else.
        <ReplyForm
          key={conversation.key}
          repairs={repairs.map(({ id: repairId, number, subject, needsReply }) => ({ id: repairId, number, subject, needsReply }))}
          savedReplies={savedReplies}
          reach={reach}
          canSetUp={canSetUp}
        />
      ) : (
        <div id="inbox-reply" className="flex scroll-mb-4 flex-col gap-3 border-t border-border p-4">
          <p className="text-[14px] leading-relaxed text-muted-foreground">
            {kind === "enquiry"
              ? "This person is not a customer yet, so you cannot reply from here. Open the enquiry to start a repair, or contact them yourself."
              : "This customer has no repair yet. Replies are kept on a repair, so start one first, or contact them yourself."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="xl">
              <Link href={kind === "enquiry" ? `/leads/${id}` : `/tickets/new?customerId=${id}`}>{kind === "enquiry" ? "Open enquiry" : "New repair"}</Link>
            </Button>
            {email ? <Button asChild size="xl" variant="outline"><a href={`mailto:${email}`}><Mail aria-hidden />Email them</a></Button> : null}
          </div>
        </div>
      )}
    </>
  );
}

function Message({ message, customer, repairNumber, now, zone }: { message: InboxMessage; customer: string; repairNumber?: number; now: number; zone: string }) {
  const shop = message.from === "shop";
  const when = formatInZone(message.at, sameZonedYear(message.at, now, zone) ? "EEE d MMM, h:mm a" : "d MMM yyyy, h:mm a", zone);
  const subject = message.subject && !STOCK_SUBJECT.test(message.subject) ? message.subject : null;
  const facts = [
    shop ? (message.authorName ?? "Your shop") : customer,
    message.via,
    repairNumber === undefined ? null : `Repair #${repairNumber}`,
  ].filter(Boolean);
  return (
    <li className={cn("flex max-w-[88%] flex-col gap-1", shop ? "items-end self-end" : "items-start self-start")}>
      <p className={cn("text-[12.5px] text-muted-foreground [overflow-wrap:anywhere]", shop && "text-right")}>
        {facts.join(" · ")} · <time dateTime={message.at.toISOString()}>{when}</time>
      </p>
      <div className={cn("max-w-full rounded-xl px-3.5 py-2.5", shop ? "rounded-tr-sm bg-accent-soft" : "rounded-tl-sm border border-border bg-surface")}>
        {subject ? <p className="mb-1 text-[14px] font-semibold text-foreground [overflow-wrap:anywhere]">{subject}</p> : null}
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground [overflow-wrap:anywhere]">{message.body}</p>
      </div>
      {shop ? (
        message.deliveries.length > 0 ? (
          <ul className="flex flex-col items-end gap-0.5">
            {message.deliveries.map((delivery) => (
              <li key={delivery.channel} className={cn("flex items-start gap-1.5 text-right text-[12.5px]", delivery.ok ? "text-muted-foreground" : "font-medium text-destructive")}>
                {delivery.ok ? <Check aria-hidden className="mt-0.5 size-3.5 shrink-0" /> : <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />}
                {delivery.words}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-muted-foreground">Saved on the repair. No email or text on record.</p>
        )
      ) : null}
    </li>
  );
}
