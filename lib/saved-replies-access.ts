/**
 * Who may add or delete the shop's saved replies. Pure, so client components
 * can ask too.
 *
 * THE POLICY (the one Settings > Saved replies has always used)
 *   OWNER and FRONT_DESK manage the list: add a reply, delete one.
 *   Everyone who can message a customer, a technician included, can USE a
 *   saved reply: picking one only copies its words into the message.
 *
 * Enforced on the server by every action that writes a saved reply
 * (app/(app)/settings/actions.ts and app/(app)/tickets/actions.ts). The
 * repair screen hides "Manage" from anyone else; hiding it is only what the
 * policy looks like (QA round 3).
 */

export const SAVED_REPLY_MANAGERS = ["OWNER", "FRONT_DESK"] as const;

export function canManageSavedReplies(role: string | null | undefined): boolean {
  return (SAVED_REPLY_MANAGERS as readonly string[]).includes(role ?? "");
}

/** What a saved-reply write says to anyone else, returned as data (Next hides thrown messages). */
export const SAVED_REPLIES_REFUSED = "Only an owner or front desk can manage saved replies.";
