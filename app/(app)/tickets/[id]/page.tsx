import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceStrict } from "date-fns/formatDistanceStrict";

import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseChecklist } from "@/lib/checklist";
import { labourAmountCents, readLabourSettings, roundSecondsUp } from "@/lib/labour";
import { activeLocations } from "@/lib/location";
import { calcTotals, formatCents } from "@/lib/money";
import { canSeeMoney } from "@/lib/money-access";
import { IMPORT_TOTAL_NOTE } from "@/lib/imported-repairs";
import { canManageSavedReplies } from "@/lib/saved-replies-access";
import { smsDriverName } from "@/lib/comms/config";
import { customerWarranties } from "@/lib/warranty";
import { readUiPrefs } from "@/lib/prefs";
import { formatInZone } from "@/lib/shop-time";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { CopyableId } from "@/components/ui/copyable-id";
import { ICONS } from "@/components/ui/icons";
import { SummarizeTicketButton } from "@/components/ai/summarize-dialog";
import {
  AttachmentsCard,
  type AttachmentRow,
} from "@/components/tickets/attachments-card";
import { ChargesCard } from "@/components/tickets/charges-card";
import { CheckedInHandoff } from "@/components/tickets/checked-in-handoff";
import { QuoteToBill } from "@/components/tickets/quote-to-bill";
import { ChecklistCard } from "@/components/tickets/checklist-card";
import { TicketLocation } from "@/components/tickets/ticket-location";
import { CustomFieldsCard } from "@/components/tickets/custom-fields-card";
import { DepositCard, type DepositRow } from "@/components/tickets/deposit-card";
import { PartsCard, type PartOrderRow } from "@/components/tickets/parts-card";
import { isTerminalPartStatus } from "@/components/tickets/part-meta";
import { MoreActions } from "@/components/tickets/more-actions";
import { NewQuoteButton } from "@/components/tickets/new-quote-button";
import { PickupActions } from "@/components/tickets/pickup-actions";
import { RepairHeader } from "@/components/tickets/repair-header";
import { deviceName, dueWords } from "@/components/tickets/repair-card-facts";
import { JobActionsProvider } from "@/components/tickets/job-actions";
import { JobHeader } from "@/components/tickets/job-header";
import { JobPrimaryAction } from "@/components/tickets/job-primary-action";
import { JobQuickActions } from "@/components/tickets/job-quick-actions";
import {
  JobBillLink,
  JobBlockTitle,
  JobDetailList,
  JobMoneyLinks,
  JobScreen,
  JobTabs,
} from "@/components/tickets/job-screen";
import {
  intakePhotoId,
  invoiceDoorway,
  jobTabHref,
  offerQuoteToBill,
  openPartCount,
  parseCompose,
  parseJobTab,
  phoneLinks,
} from "@/components/tickets/job-screen-logic";
import { loadJobActionContext } from "@/components/tickets/job-action-context";
import { JobSummary } from "@/components/tickets/job-summary";
import { StatusSteps } from "@/components/tickets/status-steps";
import {
  TicketAssignee,
  TicketDueDate,
  TicketPriority,
  TicketProblemType,
} from "@/components/tickets/ticket-fields";
import {
  LiveStatusBadge,
  LiveStatusProgress,
  TicketStatusScope,
} from "@/components/tickets/ticket-status";
import {
  DeleteTicketDialog,
  EditTicketDialog,
  MakeInvoiceButton,
} from "@/components/tickets/ticket-actions";
import { Timeline } from "@/components/tickets/timeline";
import { TimerCard, type TimeEntryRow } from "@/components/tickets/timer-card";
import { quotedPriceCents, shopCustomFields } from "@/lib/ticket-quote";
import { UpdateComposer } from "@/components/tickets/update-composer";
import { DiagnosticsCard } from "@/components/diagnostics/diagnostics-card";
import { listTicketDiagnostics } from "@/lib/diagnostics/store";
import {
  assetLabel,
  customerLabel,
  isReadyForPickup,
  isResolved,
  problemTypes,
  STALENESS_CLASS,
  STALENESS_LABEL,
  stalenessLevel,
} from "@/components/tickets/ticket-meta";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { shopId } = await requireUser();
  const { id } = await params;

  const ticket = await db.ticket.findFirst({
    where: { id, shopId },
    select: { number: true },
  });

  return {
    title: ticket ? `Repair #${ticket.number} · Repairs helper` : "Repair · Repairs helper",
  };
}

/** Deposit tenders wear the same names they do on an invoice. */
const DEPOSIT_METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  CARD: "Card",
  CHECK: "Check",
  CREDIT: "Store credit",
  OTHER: "Other",
};

/** `customFields` is untyped JSON — coerce it to flat string pairs for display. */
function readCustomFields(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  // Without check-in's own keys: the quote is a price, shown as one below.
  for (const [key, raw] of Object.entries(shopCustomFields(value))) {
    out[key] =
      raw === null || raw === undefined
        ? ""
        : typeof raw === "object"
          ? JSON.stringify(raw)
          : String(raw);
  }
  return out;
}

export default async function TicketDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { shopId, userId, role } = await requireUser();
  const [{ id }, query, prefs] = await Promise.all([params, searchParams, readUiPrefs()]);
  // A technician sees the repair, its parts and its time, never a price, a
  // balance or an invoice: the money is not loaded for them at all
  // (lib/money-access.ts).
  const showMoney = canSeeMoney(role);
  // Owner and front desk add and delete saved replies; everyone else only picks one (as in Settings).
  const canManageReplies = canManageSavedReplies(role);

  // findFirst (not findUnique) so an id belonging to another shop 404s instead
  // of leaking a row — see the tenancy contract in lib/db.ts.
  const ticket = await db.ticket.findFirst({
    where: { id, shopId },
    select: {
      id: true,
      number: true,
      subject: true,
      problemType: true,
      status: true,
      priority: true,
      dueDate: true,
      createdAt: true,
      updatedAt: true,
      resolvedAt: true,
      pickedUpAt: true,
      diagnosticNotes: true,
      customFields: true,
      assignedToId: true,
      assetId: true,
      checklist: true,
      // Which saved checklist the steps came from. Carried down to the card so
      // that removing one can offer a faithful undo (provenance included)
      // rather than a re-attach that would come back unticked.
      checklistTemplateId: true,
      isWarranty: true,
      warrantyInvoiceLineId: true,
      locationId: true,
      location: { select: { name: true } },
      customer: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          businessName: true,
          email: true,
          phone: true,
          mobile: true,
          // Whether "it is ready" can reach them, checked before it is offered.
          smsOptIn: true,
          emailOptIn: true,
        },
      },
      asset: {
        select: { id: true, type: true, make: true, model: true, serial: true },
      },
      assignedTo: { select: { id: true, name: true } },
      // The documents made from this repair, newest first: the Money section
      // links to them and the big button opens the unpaid one.
      invoices: {
        orderBy: { createdAt: "desc" },
        take: showMoney ? undefined : 0,
        // Enough to total each one (pickupMoney), so the big button can say "Take payment $X".
        select: {
          id: true,
          number: true,
          status: true,
          taxRateBps: true,
          lines: { select: { quantity: true, unitPriceCents: true, taxable: true } },
          payments: { select: { amountCents: true } },
          refunds: { select: { amountCents: true, status: true } },
        },
      },
      estimates: {
        orderBy: { createdAt: "desc" },
        take: showMoney ? undefined : 0,
        select: { id: true, number: true, status: true },
      },
      comments: {
        // What the old system charged is money, so technicians don't get that note.
        // (Spelled with the null: "not X" alone would also drop notes with no type.)
        where: showMoney ? undefined : { OR: [{ updateType: null }, { updateType: { not: IMPORT_TOTAL_NOTE } }] },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          body: true,
          isPublic: true,
          subject: true,
          updateType: true,
          channel: true,
          createdAt: true,
          author: { select: { name: true } },
        },
      },
      charges: {
        orderBy: { createdAt: "asc" },
        take: showMoney ? undefined : 0,
        select: {
          id: true,
          description: true,
          quantity: true,
          unitPriceCents: true,
          taxable: true,
          invoiceId: true,
          invoice: { select: { number: true } },
          product: { select: { category: true } },
        },
      },
      partOrders: {
        // Newest first: the part somebody just ordered is the one being chased.
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          description: true,
          supplier: true,
          quantity: true,
          costCents: true,
          status: true,
          expectedAt: true,
          orderedAt: true,
          receivedAt: true,
          notes: true,
          vendorId: true,
          product: { select: { name: true } },
          purchaseOrder: { select: { id: true, number: true } },
        },
      },
      timeEntries: {
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          userId: true,
          startedAt: true,
          endedAt: true,
          seconds: true,
          note: true,
          billable: true,
          invoiceId: true,
          user: { select: { name: true } },
        },
      },
      deposits: {
        orderBy: { createdAt: "desc" },
        take: showMoney ? undefined : 0,
        select: {
          id: true,
          amountCents: true,
          method: true,
          reference: true,
          createdAt: true,
          refundedAt: true,
          appliedInvoiceId: true,
          takenBy: { select: { name: true } },
          appliedInvoice: { select: { number: true } },
        },
      },
      attachments: {
        // Newest first: the photo somebody just took is the one being looked for.
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          fileName: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
          uploadedById: true,
          uploadedBy: { select: { name: true } },
        },
      },
    },
  });

  if (!ticket) notFound();

  // The price promised at the counter; a price, so only for those who see money.
  const quoted = showMoney ? quotedPriceCents(ticket.customFields) : null;
  const quoteFact = quoted === null ? [] : [{ label: "Quoted", value: formatCents(quoted) }];

  const [
    job,
    techs,
    products,
    customerAssets,
    locations,
    checklistTemplates,
    warranties,
    vendors,
    diagnostics,
    pairedPcs,
  ] = await Promise.all([
    // The shop row, the canned replies and the next step of this repair: the
    // same loader the side panel on the Repairs board uses, so the two never
    // offer a different next step for the same repair.
    loadJobActionContext({ shopId, showMoney, canManageReplies, ticket }),
    db.user.findMany({
      where: { shopId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.product.findMany({
      where: { shopId, active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        priceCents: showMoney,
        taxable: true,
        costCents: role === "OWNER",
        vendorId: true,
      },
    }),
    db.asset.findMany({
      where: { shopId, customerId: ticket.customer.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, type: true, make: true, model: true, serial: true },
    }),
    activeLocations(shopId),
    db.checklistTemplate.findMany({
      where: { shopId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    customerWarranties(shopId, ticket.customer.id, { activeOnly: true }),
    // Suppliers a part can be ordered from, for the part dialog and the
    // "Add to PO" menu.
    db.vendor.findMany({
      where: { shopId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    // USB health checks from the counter PC app (components/diagnostics).
    listTicketDiagnostics(shopId, ticket.id),
    // Whether "Run phone diagnostics" can say "press Diagnose" or must offer setup.
    db.desktopDevice.count({ where: { shopId, pairedAt: { not: null }, revokedAt: null } }),
  ]);
  const { shop, cannedResponses } = job;

  // Single request-time clock, so every row in this render is measured against
  // the same instant. eslint-disable: react-hooks/purity targets Client
  // Components; this is a Server Component that renders once per request.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  // Every date on this screen is read on the shop's wall (Shop.timezone), never
  // the server's: "Opened Oct 4" and "Due Oct 4" are the shop's calendar days.
  const timeZone = shop?.timezone ?? null;
  const format = (at: Date, pattern: string) => formatInZone(at, pattern, timeZone);
  const statuses = job.statuses;
  const level = stalenessLevel(ticket.updatedAt, ticket.status, now);
  const checklist = parseChecklist(ticket.checklist);
  const device = deviceName(ticket.asset);

  // The headline figure. Exactly the number the charges card foots to — the
  // header never runs its own arithmetic on money, it just shows the total
  // that is already the ticket's own.
  const chargeTotals = calcTotals(ticket.charges, shop?.taxRateBps ?? 0);

  // The claimed purchase, so the badge can link straight at the invoice it
  // was sold on. Looked up through the invoice, which carries the shopId.
  const warrantyClaim = ticket.warrantyInvoiceLineId
    ? await db.invoiceLine.findFirst({
        where: {
          id: ticket.warrantyInvoiceLineId,
          invoice: { shopId, customerId: ticket.customer.id },
        },
        select: {
          description: true,
          warrantyDays: true,
          invoice: { select: { id: true, number: true, createdAt: true } },
        },
      })
    : null;

  // The labour rate and rounding increment the shop set (Settings → Shop →
  // Labour). Each row carries what it would bill as, so the card never has to
  // reimplement the rounding the invoice will actually use.
  const labour = readLabourSettings(shop?.settings);

  const timeEntries: TimeEntryRow[] = ticket.timeEntries.map((entry) => ({
    id: entry.id,
    userName: entry.user.name,
    startedAtISO: entry.startedAt.toISOString(),
    startedAtLabel: format(entry.startedAt, "MMM d, h:mm a"),
    seconds: entry.seconds,
    running: entry.endedAt === null,
    note: entry.note,
    billable: entry.billable,
    invoiceId: entry.invoiceId,
    amountCents: showMoney ? labourAmountCents(entry.seconds ?? 0, labour) : 0,
    billableSeconds: roundSecondsUp(entry.seconds ?? 0, labour.roundingMinutes),
  }));

  // The next step (the big button, the sheets, the hand-over warning) comes
  // from loadJobActionContext above; these are the names the page reads it by.
  const { handedOver, invoice, invoiceProps, actionPair, unbilledTimeWords, firstName } = job;
  const primaryProps = job.primary;
  const showsInvoiceButton = actionPair.primary === "invoice" || actionPair.secondary === "invoice";
  // No charges of its own but billed on an invoice (a quote made into one): the
  // bill link names that invoice rather than "Nothing on the bill yet".
  const billedRow = invoice ? ticket.invoices.find((row) => row.id === invoice.id) ?? null : null;
  const billedOn =
    showMoney && billedRow && job.money
      ? {
          href: `/invoices/${billedRow.id}`,
          number: billedRow.number,
          state: job.money.kind === "due" ? `${job.money.label} · ${formatCents(job.money.dueCents)}` : job.money.label,
          total: formatCents(calcTotals(billedRow.lines, billedRow.taxRateBps).totalCents),
        }
      : null;
  // ONE way to the invoice on the Easy screen: the big button, else the bill
  // line, else the quick-action tile (invoiceDoorway, QA round 3).
  const doorway = invoiceDoorway({
    pair: actionPair,
    hasInvoice: invoice !== null,
    billNamesInvoice: ticket.charges.length === 0 && billedOn !== null,
    seesMoney: showMoney,
  });
  // Every status the repair has really been in (each move is logged with the
  // status it moved to) and where it is now: skipped steps say so in both views.
  // Just checked in (?checkedIn=1): the hand-off, once.
  const checkedIn = (Array.isArray(query.checkedIn) ? query.checkedIn[0] : query.checkedIn) === "1";
  // Only while the repair is still where check-in left it: once it is started, the
  // hand-off has done its job and would only push the repair down the page.
  const handoff = checkedIn && ticket.status.trim().toLowerCase() === "new" ? (
    <CheckedInHandoff
      ticketId={ticket.id}
      ticketNumber={ticket.number}
      customerName={firstName}
      canText={ticket.customer.smsOptIn && Boolean(ticket.customer.mobile?.trim()) && smsDriverName() !== "log"}
      canTakeDeposit={showMoney}
      depositCents={ticket.deposits.filter((deposit) => deposit.refundedAt === null).reduce((sum, deposit) => sum + deposit.amountCents, 0)}
      // "Promised Thu, Dec 3": the same month-first day as the Due chip, on the shop's calendar.
      summary={[ticket.subject, ticket.dueDate ? `Promised ${format(ticket.dueDate, "EEE, MMM d")}` : null].filter(Boolean).join(" · ")}
      doneHref={`/tickets/${ticket.id}`}
    />
  ) : null;
  const visitedStatuses = [
    ticket.status,
    ...ticket.comments.flatMap((comment) => (comment.updateType ? [comment.updateType] : [])),
  ];

  const deposits: DepositRow[] = ticket.deposits.map((deposit) => ({
    id: deposit.id,
    amountCents: deposit.amountCents,
    methodLabel: DEPOSIT_METHOD_LABELS[deposit.method] ?? deposit.method,
    reference: deposit.reference,
    takenByName: deposit.takenBy?.name ?? null,
    createdAtLabel: format(deposit.createdAt, "MMM d, h:mm a"),
    appliedInvoiceNumber: deposit.appliedInvoice?.number ?? null,
    appliedInvoiceId: deposit.appliedInvoiceId,
    refunded: deposit.refundedAt !== null,
  }));

  const myRunningEntry =
    ticket.timeEntries.find((e) => e.endedAt === null && e.userId === userId) ??
    null;

  const completedSeconds = ticket.timeEntries.reduce(
    (sum, entry) => sum + (entry.seconds ?? 0),
    0,
  );

  // Part orders are flattened here — formatted dates and the overdue verdict
  // are computed against the SAME request-time `now` as everything else on the
  // page, so the client card never has to reach for its own clock.
  const partOrders: PartOrderRow[] = ticket.partOrders.map((part) => ({
    id: part.id,
    description: part.description,
    supplier: part.supplier,
    quantity: part.quantity,
    // Cost is what the shop pays a supplier. Techs see the parts list; only the
    // owner sees the margin behind it, matching how inventory handles cost.
    costCents: role === "OWNER" ? part.costCents : null,
    status: part.status,
    expectedLabel: part.expectedAt ? format(part.expectedAt, "MMM d") : null,
    // Only an unfulfilled part can be late: a received one arrived, whenever
    // that was, and a canceled one is never coming.
    expectedOverdue:
      part.expectedAt !== null &&
      part.expectedAt.getTime() < now &&
      !isTerminalPartStatus(part.status),
    stampLabel: part.receivedAt
      ? `Received ${format(part.receivedAt, "MMM d")}`
      : part.orderedAt
        ? `Ordered ${format(part.orderedAt, "MMM d")}`
        : null,
    notes: part.notes,
    vendorId: part.vendorId,
    poNumber: part.purchaseOrder?.number ?? null,
    poId: part.purchaseOrder?.id ?? null,
    productName: part.product?.name ?? null,
  }));

  const attachments: AttachmentRow[] = ticket.attachments.map((attachment) => ({
    id: attachment.id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    createdAtLabel: format(attachment.createdAt, "MMM d"),
    uploaderName: attachment.uploadedBy?.name ?? null,
    uploadedById: attachment.uploadedById,
  }));

  // -------------------------------------------------------------------------
  // The pieces both layouts are made of.
  //
  // Full mode lays them out the way the page always has (header, tracker, two
  // columns). Easy mode puts the very same elements, with the very same props,
  // on tabs. Building each once is what guarantees that a card moved onto a tab
  // still does exactly what it did in a column.
  // -------------------------------------------------------------------------
  const easy = prefs.simple;
  const problemTypeList = problemTypes(shop?.settings);
  const techOptions = techs.map((tech) => ({ value: tech.id, label: tech.name }));
  const customerName = customerLabel(ticket.customer);
  const dash = <span className="text-faint-foreground">—</span>;

  const warrantyPill = ticket.isWarranty ? (
    warrantyClaim ? (
      <Link
        href={`/invoices/${warrantyClaim.invoice.id}`}
        title={`${warrantyClaim.description} · invoice #${warrantyClaim.invoice.number}`}
        className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <StatusPill
          tone="ready"
          dot={false}
          label={`Warranty · #${warrantyClaim.invoice.number}`}
          className="hover:underline"
        />
      </Link>
    ) : (
      <StatusPill tone="ready" dot={false} label="Warranty" />
    )
  ) : null;

  const assigneeControl = (
    <TicketAssignee
      ticketId={ticket.id}
      value={ticket.assignedToId ?? ""}
      currentLabel={ticket.assignedTo?.name ?? null}
      techs={techOptions}
    />
  );

  // The overdue chip, then the plain date — and a day is one tap away instead
  // of a round trip through the edit form. `now` is the page's single
  // request-time clock, handed down so the chip means the same thing after
  // hydration as it did on the server.
  const dueControl = (
    <TicketDueDate
      ticketId={ticket.id}
      value={ticket.dueDate ? format(ticket.dueDate, "yyyy-MM-dd") : ""}
      resolved={isResolved(ticket.status)}
      nowMs={now}
      timeZone={timeZone}
      // The chip measures from the exact time, as the repair list and the Easy header chip do.
      exactDue={ticket.dueDate?.toISOString() ?? null}
    />
  );

  // Which branch the device is physically at is a fact people change from this
  // screen, and duplicating it into the body just to host the control would put
  // the same fact in two places.
  const locationControl =
    locations.length > 1 ? (
      <TicketLocation
        ticketId={ticket.id}
        locationId={ticket.locationId}
        locations={locations}
      />
    ) : (
      (ticket.location?.name ?? dash)
    );

  const lastTouched = (
    <span
      title={STALENESS_LABEL[level]}
      className={cn(
        "rf-num text-sm",
        level === "none" || level === "fresh"
          ? "text-muted-foreground"
          : cn(
              "inline-block rounded-sm px-1.5 py-0.5 font-semibold",
              STALENESS_CLASS[level],
            ),
      )}
    >
      {/* "3 months ago", not "3mo": a customer can be reading over the counter. */}
      {now - ticket.updatedAt.getTime() < 60_000 ? "Just now" : formatDistanceStrict(ticket.updatedAt, now, { addSuffix: true })}
    </span>
  );

  const deviceValue = ticket.asset ? (
    <span title={assetLabel(ticket.asset)}>{assetLabel(ticket.asset)}</span>
  ) : (
    dash
  );

  const timelineEntries = ticket.comments.map((comment) => ({
    id: comment.id,
    body: comment.body,
    isPublic: comment.isPublic,
    subject: comment.subject,
    updateType: comment.updateType,
    channel: comment.channel,
    createdAt: comment.createdAt,
    authorName: comment.author?.name ?? null,
  }));

  // `#charges`: where "Add a charge" lands. A technician has no charges card at all.
  const chargesCard = showMoney ? (
    <div id="charges" className="scroll-mt-4">
      <ChargesCard
        ticketId={ticket.id}
        charges={ticket.charges}
        products={products.map((product) => ({ ...product, priceCents: product.priceCents ?? 0 }))}
        taxRateBps={shop?.taxRateBps ?? 0}
        warranty={ticket.isWarranty}
        easy={easy}
      />
    </div>
  ) : null;

  const checklistCard = (
    <ChecklistCard
      ticketId={ticket.id}
      items={checklist}
      templateId={ticket.checklistTemplateId}
      templates={checklistTemplates}
    />
  );

  const partsCard = (
    <PartsCard
      ticketId={ticket.id}
      ticketStatus={ticket.status}
      parts={partOrders}
      products={products.map((product) => ({
        id: product.id,
        name: product.name,
        costCents: role === "OWNER" ? product.costCents : null,
        vendorId: product.vendorId,
      }))}
      vendors={vendors}
      canPurchase={role === "OWNER"}
    />
  );

  // The PC app reads phones and tablets over USB, so a laptop or console repair
  // does not get a card it cannot use (unless reports were somehow saved on it).
  const phoneLike = !ticket.asset || /phone|tablet|ipad|watch/i.test(ticket.asset.type);
  const diagnosticsCard = diagnostics.length === 0 && !phoneLike ? null : (
    <DiagnosticsCard
      ticketId={ticket.id}
      ticketNumber={ticket.number}
      pcReady={pairedPcs > 0}
      rows={diagnostics.map((row) => ({
        ...row,
        when: format(row.createdAt, "MMM d, yyyy h:mm a"),
        by: row.createdBy?.name ?? null,
      }))}
    />
  );

  const timelineCard = (
    <Timeline now={now} statuses={statuses} entries={timelineEntries} easy={easy} timeZone={timeZone} />
  );

  const customFieldsCard = (
    <CustomFieldsCard
      ticketId={ticket.id}
      fields={readCustomFields(ticket.customFields)}
    />
  );

  const timerCard = (
    <TimerCard
      ticketId={ticket.id}
      entries={timeEntries}
      completedSeconds={completedSeconds}
      showMoney={showMoney}
      myRunningEntry={
        myRunningEntry
          ? (timeEntries.find((e) => e.id === myRunningEntry.id) ?? null)
          : null
      }
    />
  );

  const depositCard =
    showMoney ? (
      <DepositCard
        ticketId={ticket.id}
        ticketNumber={ticket.number}
        customerName={customerName}
        deposits={deposits}
        isOwner={role === "OWNER"}
      />
    ) : null;

  const attachmentsCard = (
    <AttachmentsCard
      ticketId={ticket.id}
      attachments={attachments}
      currentUserId={userId}
      isOwner={role === "OWNER"}
      easy={easy}
    />
  );

  /** Print, summarize, invoice, edit, delete: everything that is not the next step. */
  const moreItems = (showInvoice: boolean) => (
    <>
      <Button asChild variant="outline">
        <Link href={`/print/tickets/${ticket.id}`}>
          <ICONS.print />
          Print work order
        </Link>
      </Button>
      <SummarizeTicketButton ticketId={ticket.id} />
      {/* Quotes are money: a technician never gets the button (lib/money-access.ts). */}
      {showMoney ? <NewQuoteButton ticketId={ticket.id} /> : null}
      {showInvoice && showMoney ? (
        <MakeInvoiceButton
          {...invoiceProps}
          trigger={{ variant: "outline", size: "default" }}
          hideWhenPosOff={actionPair.primary === "till"}
        />
      ) : null}
      <EditTicketDialog
        ticketId={ticket.id}
        trigger={{ variant: "outline", size: "default" }}
        values={{
          subject: ticket.subject,
          problemType: ticket.problemType,
          priority: ticket.priority,
          assignedToId: ticket.assignedToId,
          assetId: ticket.assetId,
          dueDate: ticket.dueDate
            ? format(ticket.dueDate, "yyyy-MM-dd")
            : "",
          diagnosticNotes: ticket.diagnosticNotes ?? "",
          warrantyInvoiceLineId: ticket.warrantyInvoiceLineId,
        }}
        warranties={warranties.map((row) => ({
          value: row.id,
          label: row.description,
          hint: `Invoice #${row.invoiceNumber} · expires ${format(row.expiresAt, "MMM d, yyyy")}`,
        }))}
        problemTypes={problemTypeList}
        techs={techOptions}
        assets={customerAssets.map((asset) => ({
          value: asset.id,
          label: assetLabel(asset),
        }))}
      />
      {role === "OWNER" ? (
        <DeleteTicketDialog
          ticketId={ticket.id}
          ticketNumber={ticket.number}
          labelled
        />
      ) : null}
    </>
  );
  const moreActions = (showInvoice: boolean) => <MoreActions>{moreItems(showInvoice)}</MoreActions>;

  // ===========================================================================
  // EASY MODE — a repair job screen, like a POS: who and what, where it stands,
  // one big next step, quick actions, and one section at a time.
  // ===========================================================================
  if (easy) {
    const parsedTab = parseJobTab(query.tab);
    // No Money tab for a technician: a stale ?tab=money link opens Work.
    const tab = !showMoney && parsedTab === "money" ? "work" : parsedTab;
    const compose = parseCompose(query.compose);
    const dialLinks = phoneLinks(ticket.customer.mobile ?? ticket.customer.phone);

    return (
      <TicketStatusScope status={ticket.status}>
        <JobActionsProvider
          {...job.provider}
        >
          <JobScreen
            header={
              <>
              {handoff}
              <JobHeader
                // No "Repairs" link here: the shell's Back is the one way back.
                number={ticket.number}
                title={device ?? ticket.subject}
                subject={device ? ticket.subject : null}
                deviceType={ticket.asset?.type}
                photoId={intakePhotoId(ticket.attachments)}
                status={
                  <>
                    {/* A phone says it in large words on the progress line right below. */}
                    <LiveStatusBadge status={ticket.status} className="py-1 text-label max-sm:hidden" />
                    {handedOver ? (
                      <PickupActions ticketId={ticket.id} isReady={isReadyForPickup(ticket.status)} pickedUp />
                    ) : null}
                  </>
                }
                statusOnPhone={handedOver}
                due={dueWords(ticket.dueDate, isResolved(ticket.status), now, timeZone)}
                priority={ticket.priority}
                customer={{
                  id: ticket.customer.id,
                  name: customerName,
                  phone: ticket.customer.mobile ?? ticket.customer.phone,
                }}
                extras={warrantyPill}
                more={moreActions(!showsInvoiceButton)}
              />
              </>
            }
            steps={<StatusSteps statuses={statuses} visited={visitedStatuses} />}
            side={
              <>
                <JobPrimaryAction {...primaryProps} placement="side" />
                <JobSummary
                  facts={[
                    { label: "Device", value: deviceValue, wide: true },
                    { label: "Assigned to", value: assigneeControl },
                    { label: "Due", value: dueControl },
                    ...quoteFact,
                    { label: "Location", value: locationControl },
                    { label: "Last touched", value: lastTouched },
                  ]}
                />
                <JobQuickActions
                  ticketId={ticket.id}
                  products={products.map((product) => ({
                    id: product.id,
                    name: product.name,
                    costCents: role === "OWNER" ? product.costCents : null,
                    vendorId: product.vendorId,
                  }))}
                  vendors={vendors}
                  invoice={invoice}
                  invoiceProps={invoiceProps}
                  showMoney={showMoney}
                  offerInvoice={!showsInvoiceButton}
                  invoiceWhenPosOff={actionPair.primary === "till"}
                  linkInvoice={doorway === "tile"}
                  more={moreItems(false)}
                />
              </>
            }
            main={
              <>
                <JobTabs
                  ticketId={ticket.id}
                  active={tab}
                  counts={{
                    openParts: openPartCount(ticket.partOrders),
                    comments: ticket.comments.length,
                    attachments: ticket.attachments.length,
                    charges: ticket.charges.length,
                  }}
                  showMoney={showMoney}
                />

                {tab === "work" ? (
                  <>
                    {showMoney ? (
                      <JobBillLink
                        href={`${jobTabHref(ticket.id, "money")}${ticket.charges.length === 0 ? "&charge=1#charges" : ""}`}
                        lines={ticket.charges.length}
                        total={ticket.charges.length > 0 ? formatCents(chargeTotals.totalCents) : null}
                        unbilledTime={unbilledTimeWords}
                        billed={billedOn}
                        billedLinked={doorway === "bill"}
                      />
                    ) : null}
                    {showMoney && quoted !== null && offerQuoteToBill({ quotedCents: quoted, charges: ticket.charges.length, invoices: ticket.invoices }) ? (
                      <QuoteToBill ticketId={ticket.id} quotedCents={quoted} description={ticket.subject} />
                    ) : null}
                    {partsCard}
                    {checklistCard}
                    {diagnosticsCard}
                    {timerCard}
                  </>
                ) : null}

                {tab === "updates" ? (
                  <>
                    <UpdateComposer
                      key={compose ?? "none"}
                      easy
                      ticketId={ticket.id}
                      currentStatus={ticket.status}
                      statuses={statuses}
                      cannedResponses={cannedResponses}
                      canManageReplies={canManageReplies}
                      customerEmail={ticket.customer.email}
                      initialPublic={compose === "message"}
                      autoFocus={compose !== null}
                    />
                    {timelineCard}
                  </>
                ) : null}

                {tab === "photos" ? attachmentsCard : null}

                {tab === "customer" ? (
                  <>
                    {/* Who they are and the repair's own record. Device, Assigned to, Due, Quoted and
                        Location are not repeated here: At a glance (JobSummary) is their one home. */}
                    <JobDetailList
                      rows={[
                        {
                          label: "Customer",
                          value: (
                            <Link
                              href={`/customers/${ticket.customer.id}`}
                              className="font-semibold text-accent-soft-foreground hover:underline"
                            >
                              {customerName}
                            </Link>
                          ),
                        },
                        {
                          label: "Phone",
                          value: dialLinks ? (
                            <a href={dialLinks.tel} className="text-accent-soft-foreground hover:underline">
                              {dialLinks.display}
                            </a>
                          ) : (
                            <span className="text-faint-foreground">None on file</span>
                          ),
                        },
                        {
                          label: "Email",
                          value: ticket.customer.email ? (
                            <a
                              href={`mailto:${ticket.customer.email}`}
                              className="text-accent-soft-foreground hover:underline"
                            >
                              {ticket.customer.email}
                            </a>
                          ) : (
                            <span className="text-faint-foreground">None on file</span>
                          ),
                        },
                        {
                          label: "Problem type",
                          value: (
                            <TicketProblemType
                              ticketId={ticket.id}
                              value={ticket.problemType}
                              problemTypes={problemTypeList}
                            />
                          ),
                        },
                        {
                          label: "Priority",
                          value: <TicketPriority ticketId={ticket.id} value={ticket.priority} />,
                        },
                        { label: "Opened", value: format(ticket.createdAt, "MMM d, yyyy") },
                        ...(ticket.resolvedAt
                          ? [{ label: "Resolved", value: format(ticket.resolvedAt, "MMM d, yyyy h:mm a") }]
                          : []),
                        ...(ticket.pickedUpAt
                          ? [{ label: "Picked up", value: format(ticket.pickedUpAt, "MMM d, yyyy h:mm a") }]
                          : []),
                        ...(warrantyPill ? [{ label: "Warranty", value: warrantyPill }] : []),
                        {
                          label: "Repair number",
                          value: <CopyableId value={`#${ticket.number}`} label="repair number" />,
                        },
                      ]}
                    />
                    {ticket.diagnosticNotes ? (
                      <section className="flex flex-col gap-2">
                        <JobBlockTitle>Diagnostic notes</JobBlockTitle>
                        <p className="whitespace-pre-wrap rounded-xl border border-border bg-surface px-4 py-3 text-[14px] leading-relaxed text-foreground">
                          {ticket.diagnosticNotes}
                        </p>
                      </section>
                    ) : null}
                    {customFieldsCard}
                  </>
                ) : null}

                {tab === "money" ? (
                  <>
                    <JobMoneyLinks
                      invoices={ticket.invoices}
                      estimates={ticket.estimates}
                    />
                    {chargesCard}
                    {depositCard}
                  </>
                ) : null}
              </>
            }
            pinned={<JobPrimaryAction {...primaryProps} placement="pinned" />}
          />
        </JobActionsProvider>
      </TicketStatusScope>
    );
  }

  // ===========================================================================
  // FULL MODE — the dense back-office layout, exactly as it has always been.
  // ===========================================================================
  return (
    /*
      The scope carries ONE fact — the ticket's status — from the controls that
      change it (the update composer, the pickup buttons) to the two places
      that show it (the header badge, the pipeline tracker), so a status move
      lands on screen with the press instead of a round trip later. See
      components/tickets/ticket-status.tsx; everything below still receives the
      server's truth as a prop, and the scope only ever paints ahead of it
      while a write is actually in flight.
    */
    <TicketStatusScope status={ticket.status}>
      {/* The same provider (and the same sheets) as Easy mode: the big button
          below is chosen by the same jobActions table. */}
      <JobActionsProvider
        {...job.provider}
      >
      {/* gap-6 between page sections, gap-5 inside the two card stacks below —
          the same rhythm the customer and lead hubs use. */}
      <div className="flex flex-col gap-6">
        {handoff}
        {/* ------------------------------------------------------------ header */}
        {/*
          One big title, the status beside it, the customer one tap away, and
          ONE black button: the next step for this repair. Everything else
          (print, summarize, invoice, edit, delete) sits behind "More".

          The next step follows the repair: while the device is still here it is
          the notice / hand-over, which is the first thing this page has always
          offered; once it has gone it is the invoice, if there is anything left
          to bill.
        */}
        <RepairHeader
          back={{ label: "Repairs", href: "/tickets" }}
          number={ticket.number}
          title={device ?? ticket.subject}
          subject={device ? ticket.subject : null}
          status={
            <>
              <LiveStatusBadge status={ticket.status} className="py-1 text-label" />
              {handedOver ? (
                <PickupActions
                  ticketId={ticket.id}
                  isReady={isReadyForPickup(ticket.status)}
                  pickedUp
                />
              ) : null}
            </>
          }
          customer={{
            id: ticket.customer.id,
            name: customerName,
            phone: ticket.customer.mobile ?? ticket.customer.phone,
          }}
          details={
            <>
              {/* Status keeps the update composer — a status change is paired
                  with the note that explains it. Priority has no such pairing:
                  it is one value, and this is where it is read. */}
              <TicketPriority ticketId={ticket.id} value={ticket.priority} />
              {warrantyPill}
              {/* The problem type is editable where it already sat. */}
              <TicketProblemType
                ticketId={ticket.id}
                value={ticket.problemType}
                problemTypes={problemTypeList}
              />
              <span>Opened {format(ticket.createdAt, "MMM d, yyyy")}</span>
              {/* The number is already in the title; the copy button is for the desk,
                  not the phone, where a second 48px row for it is not worth the room. */}
              <span className="hidden sm:inline-flex">
                <CopyableId value={`#${ticket.number}`} label="repair number" />
              </span>
            </>
          }
          primary={<JobPrimaryAction {...primaryProps} placement="inline" />}
          more={moreActions(!showsInvoiceButton)}
          facts={[
            { label: "Device", value: deviceValue },
            { label: "Assigned to", value: assigneeControl },
            { label: "Due", value: dueControl },
                    ...quoteFact,
            { label: "Location", value: locationControl },
            { label: "Last touched", value: lastTouched },
            // No charges yet, no total: "$0.00" would be the loudest fact on
            // the screen about the emptiest thing on it.
            ...(showMoney && ticket.charges.length > 0
              ? [
                  {
                    label: "Total",
                    value: (
                      <span className="rf-num font-semibold">
                        {formatCents(chargeTotals.totalCents)}
                      </span>
                    ),
                  },
                ]
              : []),
          ]}
        />

        {/* ---------------------------------------------------------- progress */}
        <LiveStatusProgress statuses={statuses} current={ticket.status} visited={visitedStatuses} />

        {/* ------------------------------------------------------------- body */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="flex flex-col gap-5 lg:col-span-2">
            <UpdateComposer
              ticketId={ticket.id}
              currentStatus={ticket.status}
              statuses={statuses}
              cannedResponses={cannedResponses}
              canManageReplies={canManageReplies}
              customerEmail={ticket.customer.email}
            />

            {chargesCard}

            {checklistCard}

            {diagnosticsCard}

            {partsCard}

            {timelineCard}
          </div>

          <aside className="flex flex-col gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Details</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3.5 text-sm">
                <Fact label="Email" title={ticket.customer.email ?? undefined}>
                  {ticket.customer.email ? (
                    <a
                      href={`mailto:${ticket.customer.email}`}
                      className="text-accent-soft-foreground hover:underline"
                    >
                      {ticket.customer.email}
                    </a>
                  ) : (
                    <span className="text-faint-foreground">None on file</span>
                  )}
                </Fact>
                <Fact label="Phone">
                  {ticket.customer.mobile ?? ticket.customer.phone ?? (
                    <span className="text-faint-foreground">None on file</span>
                  )}
                </Fact>
                {ticket.resolvedAt ? (
                  <Fact label="Resolved">
                    {format(ticket.resolvedAt, "MMM d, yyyy h:mm a")}
                  </Fact>
                ) : null}
                {ticket.diagnosticNotes ? (
                  <div className="border-t border-border pt-3.5">
                    <p className="mb-1.5 text-sm text-muted-foreground">
                      Diagnostic notes
                    </p>
                    <p className="whitespace-pre-wrap text-base leading-relaxed text-foreground">
                      {ticket.diagnosticNotes}
                    </p>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {customFieldsCard}

            {timerCard}

            {depositCard}

            {attachmentsCard}
          </aside>
        </div>
      </div>
      </JobActionsProvider>
    </TicketStatusScope>
  );
}

/**
 * A key/value line in the sidebar's Details card.
 *
 * Wears the same label as the header's metadata columns — 11.5px, medium,
 * faint — so the two read as the same kind of fact rather than two competing
 * typographies. The facts that belong to the object itself (customer, device,
 * tech, due, location, staleness) live in the header strip; what is left here
 * is the contact detail you dial while the ticket is open.
 */
function Fact({
  label,
  title,
  children,
}: {
  label: string;
  /** The untruncated value, for the facts long enough to lose their tail. */
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <dl className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd title={title} className="truncate text-base text-foreground">
        {children}
      </dd>
    </dl>
  );
}
