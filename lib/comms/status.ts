/**
 * What a `CommunicationLog.status` means to a person. Pure, so the browser can
 * read it too. "logged" is the driver that only prints: email or texting is
 * switched off here, and NOTHING LEFT THE SHOP. Only "sent" ever counts as sent.
 */

export type Channel = "EMAIL" | "SMS";

export const wasSent = (status: string): boolean => status === "sent";
export const wasSwitchedOff = (status: string): boolean => status === "logged";

/** Where an owner finds how to switch it on. */
export const MESSAGING_SETTINGS = "/settings?tab=messaging";
export const OWNER_MESSAGING_HINT = "Settings, then Messaging, says how to switch it on.";

/** "Email is switched off, so nothing was sent. Copy the link, print it or call them instead." */
export function switchedOffWords(channel: Channel, options: { owner?: boolean; instead?: string } = {}): string {
  const what = channel === "SMS" ? "Texting is" : "Email is";
  return `${what} switched off, so nothing was sent. ${options.instead ?? "Copy the link, print it or call them instead."}${options.owner ? ` ${OWNER_MESSAGING_HINT}` : ""}`;
}

/**
 * The provider never answered, so it may have gone out. Never tried again on
 * its own: a second copy is worse than a missing one.
 */
export const NO_ANSWER = "failed: no answer, it may have gone out";
