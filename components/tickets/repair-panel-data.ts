import { db } from "@/lib/db";
import { calcTotals } from "@/lib/money";
import { canManageSavedReplies } from "@/lib/saved-replies-access";
import { canSeeMoney } from "@/lib/money-access";
import { jobActionTicketSelect, loadJobActionContext, type JobActionContext } from "./job-action-context";
import { deviceImageSource } from "@/lib/inventory/product-images";
import { devicePhoto } from "./repair-board-data";
import { deviceName, dueWords, type DueWords } from "./repair-card-facts";
import { customerLabel, isResolved } from "./ticket-meta";

/**
 * The one repair the side panel on the Repairs board shows (`?open=<id>`):
 * one shop-scoped findFirst, then the same next-step context the repair page
 * builds (loadJobActionContext), so the panel's big button is the repair
 * screen's own.
 *
 * MONEY. The bill is loaded only for someone who sees money. For a technician
 * the invoices and charges are `take: 0` in the query (never fetched, the same
 * as the repair page) and `bill` is null (lib/money-access.ts).
 */

export type RepairPanelData = {
  id: string;
  number: number;
  /** The device, or the problem when no device is recorded. */
  title: string;
  /** "#1008 · Owen Fitzgerald". */
  subtitle: string;
  /** The device family's photo (/images/...), from the saved device or else the title; null when none fits. */
  photo: string | null;
  status: string;
  /** The problem, as written at check-in. */
  subject: string;
  notes: string | null;
  due: DueWords | null;
  tech: string | null;
  customer: { id: string; name: string; phone: string | null };
  job: Pick<JobActionContext, "provider" | "primary" | "actionPair">;
  /** The charges and their total; null for a technician, who never sees a price. */
  bill: {
    lines: { id: string; description: string; quantity: number; amountCents: number }[];
    taxCents: number;
    totalCents: number;
  } | null;
};

export async function loadRepairPanel(input: {
  shopId: string;
  role: string;
  ticketId: string;
  /** The page's request-time clock, so "Overdue 2d" matches the card it was opened from. */
  now: number;
}): Promise<RepairPanelData | null> {
  const { shopId, role, ticketId, now } = input;
  if (!ticketId) return null;
  const showMoney = canSeeMoney(role);

  // findFirst with the shopId (not findUnique): an id from another shop is
  // simply not found, and the board opens without a panel.
  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, shopId },
    select: {
      ...jobActionTicketSelect(showMoney),
      number: true,
      subject: true,
      dueDate: true,
      diagnosticNotes: true,
      asset: { select: { type: true, make: true, model: true } },
      assignedTo: { select: { name: true } },
    },
  });
  if (!ticket) return null;

  const job = await loadJobActionContext({ shopId, showMoney, canManageReplies: canManageSavedReplies(role), ticket });
  const timeZone = job.shop?.timezone ?? null;
  const device = deviceName(ticket.asset);
  const customer = customerLabel(ticket.customer);
  const totals = showMoney ? calcTotals(ticket.charges, job.shop?.taxRateBps ?? 0) : null;

  return {
    id: ticket.id,
    number: ticket.number,
    title: device ?? ticket.subject,
    subtitle: `#${ticket.number} · ${customer}`,
    photo: devicePhoto(ticket.asset) ?? deviceImageSource(ticket.subject)?.src ?? null,
    status: ticket.status,
    subject: ticket.subject,
    notes: ticket.diagnosticNotes?.trim() || null,
    due: dueWords(ticket.dueDate, isResolved(ticket.status), now, timeZone),
    tech: ticket.assignedTo?.name ?? null,
    customer: {
      id: ticket.customer.id,
      name: customer,
      phone: ticket.customer.mobile ?? ticket.customer.phone,
    },
    job: { provider: job.provider, primary: job.primary, actionPair: job.actionPair },
    bill: totals
      ? {
          lines: ticket.charges.map((charge) => ({
            id: charge.id,
            description: charge.description,
            quantity: charge.quantity,
            amountCents: charge.quantity * charge.unitPriceCents,
          })),
          taxCents: totals.taxCents,
          totalCents: totals.totalCents,
        }
      : null,
  };
}
