/**
 * What marks a repair as brought in from another system (Import repairs).
 *
 * Pure constants, so the importer, the campaign engine and the repair screen
 * all name the same thing.
 *
 * `Ticket.source` tells the two cases apart because they behave differently:
 * a FINISHED import is history, and must never count as something that just
 * happened in this shop. An import that is still OPEN is live work, and when it
 * is finished here it gets the same follow-up as any other repair.
 */
export const IMPORTED_FINISHED = "import";
export const IMPORTED_OPEN = "import_open";
export const IMPORTED_SOURCES = [IMPORTED_FINISHED, IMPORTED_OPEN];

/** The custom field that shows the number the repair had in the old system. */
export const OLD_NUMBER_FIELD = "Old ticket number";

/** `TicketComment.updateType` of the two internal notes an import writes. */
export const IMPORT_NOTE = "Imported";
/** Kept apart from the history note because it is money: technicians don't see it. */
export const IMPORT_TOTAL_NOTE = "Old total";
