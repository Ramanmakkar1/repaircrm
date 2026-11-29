import type { Prisma } from "@prisma/client";

import { artKeyFromSrc, type ArtKey } from "@/components/ui/art";
import { deviceImageSource } from "@/lib/inventory/product-images";
import type { BoardCard } from "./repair-board";
import { sortBoardCards } from "./repair-board-logic";
import { deviceName, dueWords } from "./repair-card-facts";
import { customerLabel, relativeShort } from "./ticket-meta";

/**
 * From database rows to board cards, on the server. Kept out of
 * repair-board-logic.ts (which the client board imports) because the device
 * icon is matched against the device catalogue, which has no business in the
 * browser bundle.
 */

/** The light select the board loads: what a card shows and what the urgency sort reads. Nothing about money. */
export const BOARD_CARD_SELECT = {
  id: true,
  number: true,
  subject: true,
  status: true,
  priority: true,
  dueDate: true,
  createdAt: true,
  customer: { select: { firstName: true, lastName: true, businessName: true } },
  assignedTo: { select: { name: true } },
  asset: { select: { type: true, make: true, model: true } },
} satisfies Prisma.TicketSelect;

export type BoardRow = Prisma.TicketGetPayload<{ select: typeof BOARD_CARD_SELECT }>;

/** The device family's icon (phone, laptop, console...), never an exact model. */
export function deviceArt(asset: { type: string; make: string | null; model: string | null } | null): ArtKey | null {
  if (!asset) return null;
  const source = deviceImageSource([asset.type, asset.make, asset.model].filter(Boolean).join(" "));
  return artKeyFromSrc(source?.src);
}

/** "Checked in 3d ago", "Checked in just now". */
export function ageWords(createdAt: Date, now: number): string {
  const short = relativeShort(createdAt, now);
  return short === "just now" ? "Checked in just now" : `Checked in ${short} ago`;
}

/** The cards in the order every column shows them (the list's `?sort=`, most urgent first by default). */
export function toBoardCards(
  rows: readonly BoardRow[],
  options: { now: number; timeZone: string | null; sort: string },
): BoardCard[] {
  return sortBoardCards(rows, options.sort).map((row) => ({
    id: row.id,
    number: row.number,
    subject: row.subject,
    status: row.status,
    device: deviceName(row.asset),
    art: deviceArt(row.asset),
    customer: customerLabel(row.customer),
    tech: row.assignedTo?.name ?? null,
    // Open work only, so never "resolved": a date in the past is late.
    due: dueWords(row.dueDate, false, options.now, options.timeZone),
    age: ageWords(row.createdAt, options.now),
  }));
}
