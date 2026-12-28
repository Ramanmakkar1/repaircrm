import { randomUUID } from "node:crypto";

import { db } from "@/lib/db";
import { UNPLACED_ID } from "@/lib/product-feedback";

import { isDuplicate } from "./inbound";

/**
 * A text or email no shop can safely be given.
 *
 * Kept in the platform operator's own inbox (/platform/feedback), which belongs
 * to no shop and which no shop login can open. No shop is named on it, so a
 * shop's own data and deletion never touch it. Nothing is sent back to the
 * person who wrote.
 */
export async function recordUnplaced(input: {
  channel: "EMAIL" | "SMS";
  /** Made from the provider's message id, so a repeat delivery is kept once. */
  recordId: string | null;
  from: string;
  /** The addresses an email was sent to. */
  to?: string[];
  subject?: string | null;
  body: string;
  reason: string;
}): Promise<void> {
  const about = [
    input.reason,
    input.to?.length ? `Sent to: ${input.to.join(", ").slice(0, 300)}` : null,
    input.subject ? `Subject: ${input.subject.slice(0, 200)}` : null,
  ].filter(Boolean);
  try {
    await db.productFeedback.create({
      data: {
        id: input.recordId ?? `${UNPLACED_ID}${randomUUID()}`,
        kind: "OTHER",
        title: `${input.channel === "SMS" ? "Text" : "Email"} from ${input.from.slice(0, 80)} was not given to a shop`,
        detail: `${about.join("\n")}\n\nThey wrote:\n${input.body.slice(0, 4000)}`,
      },
    });
  } catch (error) {
    // The same message delivered again: the first one is saved.
    if (!isDuplicate(error)) throw error;
  }
}
