"use server";

import { revalidatePath } from "next/cache";

import { postUpdateAction } from "@/app/(app)/tickets/actions";
import type { ActionState } from "@/components/tickets/action-state";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { replyOutcome } from "@/lib/inbox/messages";

/** The most a reply can hold: the same ceiling an incoming message has. */
const MAX_REPLY = 20_000;

/**
 * Answer a customer from the Inbox.
 *
 * This sends nothing itself. It hands the words to `postUpdateAction`, the
 * repair screen's own "Message to customer", so who may write, opt-outs, the
 * outbox row and clearing "Needs reply" are that one path's rules. Only the
 * words go across: a status can never be changed from here.
 *
 * Afterwards it reads the outbox rows that send wrote, so the person is told
 * what really happened instead of "sent".
 */
export async function replyFromInboxAction(ticketId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { shopId } = await requireUser();
  const raw = formData.get("body");
  const body = typeof raw === "string" ? raw.trim() : "";
  if (!body) return { error: "Write a message first." };
  if (body.length > MAX_REPLY) return { error: "Keep the message under 20,000 characters." };

  const message = new FormData();
  message.set("isPublic", "on");
  message.set("body", body);

  // A minute's grace, in case the database's clock is not this server's.
  const since = new Date(Date.now() - 60_000);
  const result = await postUpdateAction(ticketId, {}, message);
  if (!result.ok) return result;

  const [ticket, rows] = await Promise.all([
    db.ticket.findFirst({ where: { id: ticketId, shopId }, select: { number: true } }),
    db.communicationLog.findMany({
      // endsWith: a text carries the repair number in front of the words.
      where: { shopId, ticketId, direction: "OUT", createdAt: { gte: since }, body: { endsWith: body } },
      orderBy: { createdAt: "desc" },
      distinct: ["type"],
      select: { type: true, status: true },
    }),
  ]);

  revalidatePath("/inbox");
  revalidatePath("/inbox/[id]", "page");
  return { ok: true, ...replyOutcome(rows, ticket?.number ?? 0) };
}
