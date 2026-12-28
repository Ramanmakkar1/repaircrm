import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";

import { customerMatchClauses, documentNumber } from "@/lib/customers/phone-search";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { locationWhere } from "@/lib/location";
import { readUiPrefs } from "@/lib/prefs";
import { canSeeMoney } from "@/lib/money-access";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { ACTIONS } from "@/components/ui/icons";
import { PageHeader, ShortLabel } from "@/components/ui/page-header";
import { ICONS } from "@/components/ui/icons";
import { RecordGrid } from "@/components/ui/record-card";
import { TicketCard } from "@/components/tickets/ticket-card";
import { RepairCard } from "@/components/tickets/repair-card";
import { RepairPager } from "@/components/tickets/repair-pager";
import { PickupCounter } from "@/components/tickets/pickup-counter";
import { loadPickupCards } from "@/components/tickets/pickup-data";
import { isPickupView, pickupSearchFields } from "@/components/tickets/pickup-card-facts";
import { RevealActiveTab } from "@/components/tickets/reveal-active-tab";
import {
  buildViewCounts,
  repairEmpty,
  type RepairEmpty,
  repairViews,
  viewCount,
  viewIsActive,
  viewPatch,
} from "@/components/tickets/repair-card-facts";
import { SavedViewsControl } from "@/components/list/saved-views";
import {
  BulkBar,
  SelectCard,
  SelectionScope,
} from "@/components/list/selection";
import { TicketBulkActions } from "@/components/tickets/ticket-bulk-actions";
import {
  TicketToolbar,
  type TicketFilterValues,
} from "@/components/tickets/ticket-toolbar";
import {
  isReadyForPickup,
  isResolved,
  NEEDS_REPLY_FILTER,
  RESOLVED_STATUS,
  ticketStatuses,
} from "@/components/tickets/ticket-meta";
import { DEFAULT_TICKET_SORT, sortByUrgency, URGENCY_SORT_CAP } from "@/components/tickets/ticket-sort";
import { OPEN_PART_STATUSES } from "@/components/tickets/part-meta";
import { needsReplyTicketIds } from "@/lib/needs-reply";
import { dueTodayRange } from "@/lib/sla";
import { checklistProgress, parseChecklist } from "@/lib/checklist";
import { listSavedViews } from "@/lib/saved-views-query";
import { normalizeViewQuery, savedViewHref } from "@/lib/saved-views";
import { AreaName } from "@/components/shop-profile/area-name";
import { RepairBoard } from "@/components/tickets/repair-board";
import { BOARD_CAP, boardSummary } from "@/components/tickets/repair-board-logic";
import { BOARD_CARD_SELECT, toBoardCards } from "@/components/tickets/repair-board-data";
import { loadRepairPanel } from "@/components/tickets/repair-panel-data";
import { RepairPanel } from "@/components/tickets/repair-panel";
import { RepairSheet } from "@/components/tickets/repair-sheet";
import { RepairsViewSwitch } from "@/components/tickets/repairs-view-switch";
import { StatusViewMenu } from "@/components/tickets/status-view-menu";
import { parseRepairsView, ticketsHref } from "@/components/tickets/tickets-href";

export const metadata: Metadata = { title: "Repairs · Repairs helper" };

// Reads live shop data on every request; nothing here is safe to prerender.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function one(value: string | string[] | undefined, fallback: string): string {
  if (Array.isArray(value)) return value[0] ?? fallback;
  return value ?? fallback;
}

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [{ shopId, role }, params, prefs, branch] = await Promise.all([
    requireUser(),
    searchParams,
    readUiPrefs(),
    locationWhere(),
  ]);
  // Easy mode: picture cards, big tabs with counts. Full mode keeps the dense
  // card board with bulk selection.
  const simple = prefs.simple;
  // A technician's list carries no money: no deposits on the cards, no pickup
  // counter with balances (lib/money-access.ts).
  const showMoney = canSeeMoney(role);

  const requestedStatus = one(params.status, "open");
  const filters: TicketFilterValues = {
    q: one(params.q, "").trim(),
    status: requestedStatus,
    tech: one(params.tech, "all"),
    problemType: one(params.problemType, "all"),
    sort: one(params.sort, DEFAULT_TICKET_SORT),
    due: one(params.due, "all"),
    customerId: one(params.customerId, ""),
    // Board (the default) or List. A link that asks for one status lens (Ready
    // for pickup, Needs reply...) opens the list, which is where that lens lives.
    view: parseRepairsView(one(params.view, ""), requestedStatus),
  };
  const { q, status, tech, problemType, sort, due, customerId, view } = filters;
  const page = Math.max(1, Number.parseInt(one(params.page, "1"), 10) || 1);

  // ------------------------------------------------------------- filters ---
  // Every branch narrows an already shop-scoped `base`; shopId is never
  // overridable from the query string.
  // The branch on screen, when one is selected. `locationWhere()` re-validates
  // the cookie against this shop, so it can only ever narrow to our own rows.
  //
  // `base` is everything EXCEPT the view (status / needs reply / due): it is
  // what the Easy mode tab counts are measured over, so a tab promises exactly
  // the number of repairs it will open under the same search and filters.
  const base: Prisma.TicketWhereInput = { shopId, ...branch };

  // One request-time clock: the due filters below and every row in the render
  // must agree on where "now" is.
  const requestNow = new Date();

  // Computed for every render, not just the filtered one: the same set draws
  // the dot on each row, so one query serves both. The shop row is read
  // alongside it, before the filters: "Due today" ends at midnight in the
  // shop's time zone (Shop.timezone), not the server's.
  const [replyIds, shop] = await Promise.all([
    needsReplyTicketIds(shopId, branch.locationId),
    db.shop.findUnique({ where: { id: shopId }, select: { settings: true, timezone: true } }),
  ]);
  const needsReply = new Set(replyIds);
  const timeZone = shop?.timezone ?? null;

  if (tech === "unassigned") {
    base.assignedToId = null;
  } else if (tech !== "all") {
    base.assignedToId = tech;
  }

  if (problemType !== "all") {
    base.problemType = problemType;
  }

  if (customerId) {
    base.customerId = customerId;
  }

  if (q) {
    const asNumber = documentNumber(q);
    const like = { contains: q, mode: "insensitive" as const };
    base.OR = [
      { subject: like },
      ...(await customerMatchClauses(shopId, q)).map((customer) => ({ customer })),
      // The IMEI / serial on the device, or the device itself ("pixel 8").
      { asset: { OR: [{ serial: like }, { make: like }, { model: like }] } },
      ...(asNumber !== null ? [{ number: asNumber }] : []),
    ];
  }

  const where: Prisma.TicketWhereInput = { ...base };

  if (status === NEEDS_REPLY_FILTER) {
    // An empty `in` is a legitimate "nothing matches" rather than a no-op, so
    // the empty state is honest when the inbox is clear.
    where.id = { in: [...needsReply] };
  } else if (status === "open") {
    where.status = { not: RESOLVED_STATUS };
  } else if (status !== "all") {
    where.status = status;
  }

  // Due filters only ever mean anything for work that is still open, so they
  // exclude resolved tickets regardless of which view is selected.
  if (due === "overdue") {
    where.dueDate = { lt: requestNow };
    where.status = { not: RESOLVED_STATUS };
  } else if (due === "today") {
    // From now to midnight on the shop's own calendar (the same cut Shop overview makes).
    where.dueDate = dueTodayRange(requestNow.getTime(), timeZone);
    where.status = { not: RESOLVED_STATUS };
  }

  // The one request-time clock as a number, for every date in the render.
  const now = requestNow.getTime();

  // The Board/List switch, the same in every header so switching views never
  // moves it. New repair is not repeated here: it is in the till's top bar on
  // every screen (components/shell/workspace-controls.tsx).
  const viewActions = (current: "board" | "list", welcome = false) => (
    <>
      <RepairsViewSwitch
        view={current}
        // The board shows every open repair, so it drops a status lens; the
        // list keeps everything the board was filtered by.
        boardHref={ticketsHref({ ...filters, status: "open", view: "board" }, 1)}
        listHref={ticketsHref({ ...filters, view: "list" }, 1)}
        easy={simple}
      />
      {/* From a tablet up the bar above already says "New repair" in words, and an empty shop's welcome is its own one button. */}
      {welcome ? null : (
        <Button asChild className="sm:hidden">
          <Link href="/tickets/new">
            <ACTIONS.add />
            <ShortLabel short="New">New repair</ShortLabel>
          </Link>
        </Button>
      )}
    </>
  );

  // ------------------------------------------------------------- board ---
  // Every open repair in four fixed columns (components/tickets/repair-board).
  // One light query over the same `base` (shop, branch, tech, problem,
  // customer, search), never a finished repair, ordered in memory like the
  // list's urgency sort. A due filter set from Filters narrows it too.
  if (view === "board") {
    const boardWhere: Prisma.TicketWhereInput = { ...base, status: { not: RESOLVED_STATUS } };
    if (due === "overdue") boardWhere.dueDate = { lt: requestNow };
    else if (due === "today") boardWhere.dueDate = dueTodayRange(now, timeZone);
    // The side panel (?open=<id>): loaded alongside, shop-scoped, money only for those who see it.
    const openId = one(params.open, "").trim();

    const [lookups, rows, statusRows, lateCount, panel] = await Promise.all([
      loadToolbarLookups(shopId),
      db.ticket.findMany({
        where: boardWhere,
        orderBy: { createdAt: "desc" },
        take: BOARD_CAP + 1,
        select: BOARD_CARD_SELECT,
      }),
      db.ticket.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
      db.ticket.count({ where: { ...base, dueDate: { lt: requestNow }, status: { not: RESOLVED_STATUS } } }),
      openId ? loadRepairPanel({ shopId, role, ticketId: openId, now }) : Promise.resolve(null),
    ]);

    const capped = rows.length > BOARD_CAP;
    const cards = toBoardCards(rows.slice(0, BOARD_CAP), { now, timeZone, sort });
    const counts = buildViewCounts(
      statusRows.map((row) => ({ status: row.status, count: row._count._all })),
      { needsReply: 0, overdue: lateCount },
    );
    const ready = statusRows.reduce((sum, row) => sum + (isReadyForPickup(row.status) ? row._count._all : 0), 0);
    // This board's own URL, without ?open: every card links to it plus its id,
    // and closing the panel comes back to exactly it.
    const boardHref = ticketsHref(filters, 1);
    // Finished repairs are never on the board: a search can still reach them.
    const searchAllHref = q ? ticketsHref({ ...filters, status: "all", due: "all", view: "list" }, 1) : null;
    // No open card at all: one calm message and one next step instead of four
    // columns that each say "Nothing here". A brand-new shop gets the welcome.
    const boardFiltered = tech !== "all" || problemType !== "all" || customerId !== "" || due !== "all";
    const boardEmpty =
      cards.length === 0
        ? repairEmpty({
            status: "open",
            due,
            filtered: boardFiltered,
            q,
            anyRepairs: counts.all > 0 || tech !== "all" || problemType !== "all" || customerId !== "",
          })
        : null;
    const boardEmptyHref =
      boardEmpty?.action === "search"
        ? ticketsHref({ ...filters, q: "" }, 1)
        : boardEmpty?.action === "open"
          ? ticketsHref({ ...filters, due: "all" }, 1)
          : ticketsHref({ ...filters, q: "", tech: "all", problemType: "all", due: "all", customerId: "" }, 1);

    return (
      <div className="flex flex-col gap-3 sm:gap-5">
        <PageHeader
          title={<AreaName href="/tickets" fallback="Repairs" />}
          description={boardEmpty?.action === "new" ? undefined : boardSummary({ open: counts.open, ready, late: lateCount })}
          actions={viewActions("board", boardEmpty?.action === "new")}
        />

        <div className="flex flex-col gap-3">
          <TicketToolbar
            simple={simple}
            values={filters}
            problemTypes={lookups.problems.map((p) => p.problemType)}
            techs={lookups.techs}
          />
          {searchAllHref ? (
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              Only open repairs are on the board.
              <Link
                href={searchAllHref}
                data-touch-control
                className="inline-flex min-h-10 items-center font-semibold text-accent-soft-foreground hover:underline"
              >
                Search all repairs for &ldquo;{q}&rdquo;
              </Link>
            </p>
          ) : null}
        </div>

        {boardEmpty ? (
          <Card className="rounded-xl shadow-none">
            {boardEmpty.action === "new" ? (
              <EmptyState
                icon={ICONS.ticket}
                title={boardEmpty.title}
                hint={boardEmpty.hint}
                actionLabel={boardEmpty.label}
                actionHref="/tickets/new"
              />
            ) : (
              <EmptyState
                icon={ICONS.ticket}
                // The board holds open repairs only; the link above searches the rest.
                title={boardEmpty.action === "search" ? `No open repairs match “${q}”` : boardEmpty.title}
                hint={boardEmpty.hint}
                action={
                  <Button asChild variant="outline" size={simple ? "lg" : "default"}>
                    <Link href={boardEmptyHref}>{boardEmpty.label}</Link>
                  </Button>
                }
              />
            )}
          </Card>
        ) : (
          <RepairBoard
            cards={cards}
            statuses={ticketStatuses(shop?.settings)}
            baseHref={boardHref}
            openId={panel?.id ?? null}
            easy={simple}
            capped={capped}
          />
        )}

        {panel ? (
          <RepairSheet key={panel.id} closeHref={boardHref} title={panel.title} subtitle={panel.subtitle} photo={panel.photo}>
            <RepairPanel panel={panel} easy={simple} />
          </RepairSheet>
        ) : null}
      </div>
    );
  }

  // "Due soonest" puts undated tickets last — otherwise a null dueDate would
  // sort to the top and bury the work that actually has a deadline.
  const orderBy: Prisma.TicketOrderByWithRelationInput[] =
    sort === "due"
      ? [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }]
      : [{ createdAt: "desc" }];

  // "Most urgent first" (the default) is overdue, then due soonest, then
  // priority, with Ready for pickup last: an order SQL cannot spell over a
  // free-text status, so the open set is ordered here (lightweight rows only)
  // and the page is then loaded by id. A list of finished work has no urgency,
  // so it keeps the newest first.
  const byUrgency = sort === DEFAULT_TICKET_SORT && status !== "all" && !isResolved(status);
  const pageIds = byUrgency
    ? sortByUrgency(
        await db.ticket.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: URGENCY_SORT_CAP,
          select: { id: true, status: true, priority: true, dueDate: true, createdAt: true },
        }),
      )
        .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
        .map((row) => row.id)
    : null;

  const [{ techs, problems }, total, loaded, statusRows, overdueCount, needsReplyCount] = await Promise.all([
    loadToolbarLookups(shopId),
    db.ticket.count({ where }),
    db.ticket.findMany({
      where: pageIds ? { ...where, AND: [{ id: { in: pageIds } }] } : where,
      orderBy,
      skip: pageIds ? 0 : (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        subject: true,
        status: true,
        priority: true,
        problemType: true,
        dueDate: true,
        createdAt: true,
        updatedAt: true,
        customer: {
          select: { firstName: true, lastName: true, businessName: true },
        },
        assignedTo: { select: { name: true } },
        asset: { select: { type: true, make: true, model: true } },
        // Easy mode only: the intake photo for the card's picture. Image files
        // only, oldest first (the check-in photo), a handful at most.
        ...(simple
          ? {
              attachments: {
                where: { mimeType: { in: ["image/jpeg", "image/png", "image/webp", "image/avif"] } },
                orderBy: { createdAt: "asc" as const },
                take: 8,
                select: { id: true, fileName: true },
              },
            }
          : {}),
        // The card shows these; the table it replaced did not, so they are
        // new to this query rather than left over from it.
        checklist: true,
        depositCents: true,
        pickedUpAt: true,
        // Only the OUTSTANDING part orders — a received or canceled one is not
        // something the row should still be shouting about. Filtered here
        // rather than in the render so the page never ships rows it will
        // throw away.
        partOrders: {
          where: { status: { in: [...OPEN_PART_STATUSES] } },
          select: { status: true },
        },
      },
    }),
    // The tab counts, in both modes. Overdue is an Easy-mode tab only.
    db.ticket.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
    simple
      ? db.ticket.count({ where: { ...base, dueDate: { lt: requestNow }, status: { not: RESOLVED_STATUS } } })
      : Promise.resolve(0),
    db.ticket.count({ where: { ...base, id: { in: [...needsReply] } } }),
  ]);

  // In urgency order when the page was picked by id, and never a deposit for a technician.
  const ordered = pageIds
    ? pageIds.flatMap((id) => loaded.filter((ticket) => ticket.id === id))
    : loaded;
  const tickets = ordered.map((ticket) => ({ ...ticket, depositCents: showMoney ? ticket.depositCents : null }));

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const isFiltered =
    q !== "" ||
    status !== "open" ||
    tech !== "all" ||
    problemType !== "all" ||
    due !== "all";

  // ------------------------------------------------------------- linking ---
  /** A filter change always lands on page 1; paging keeps every filter. */
  const filterHref = (patch: Partial<TicketFilterValues>) =>
    ticketsHref({ ...filters, ...patch }, 1);
  const pageHref = (target: number) => ticketsHref(filters, target);

  // A search only looks inside the view on screen; one tap widens it to every
  // repair, finished ones included, so "not found" never just means "wrong tab".
  const searchAllHref = q && (status !== "all" || due !== "all") ? filterHref({ status: "all", due: "all" }) : null;
  const searchAll = searchAllHref ? (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
      Searching this view only.
      <Link
        href={searchAllHref}
        data-touch-control
        className="inline-flex min-h-10 items-center font-semibold text-accent-soft-foreground hover:underline"
      >
        Search all repairs for &ldquo;{q}&rdquo;
      </Link>
    </p>
  ) : null;

  // The shop's own status list. It feeds both the view tabs and the bulk
  // "Status" menu, so the two can never offer different words.
  const statuses = ticketStatuses(shop?.settings);

  /*
    This user's saved filters for this screen. `currentQuery` is normalised the
    same way a saved one is — sorted, and stripped of paging — so a view
    highlights whether you reached it by clicking its tab or by rebuilding the
    same filter by hand.
  */
  const savedViews = await listSavedViews("/tickets");
  const currentQuery = normalizeViewQuery(
    new URLSearchParams(
      Object.entries(params).flatMap(([key, value]) =>
        typeof value === "string" ? [[key, value] as [string, string]] : [],
      ),
    ).toString(),
  );

  const views = [
    { key: "open", label: "Open jobs" },
    { key: "all", label: "All" },
    // Not a status — a state the shop is in. It sits with the statuses because
    // "who is waiting on me" is the same kind of question as "what is on the
    // bench", and a front desk asks it just as often.
    { key: NEEDS_REPLY_FILTER, label: "Needs reply" },
    ...statuses.map((s) => ({ key: s, label: s })),
  ];

  const counts = buildViewCounts(
    statusRows.map((row) => ({ status: row.status, count: row._count._all })),
    { needsReply: needsReplyCount, overdue: overdueCount },
  );
  // What an empty list says in both modes, and where its one button goes. A
  // shop with no repairs at all (under the same branch and people filters)
  // gets the welcome; a search that finds nothing says so in its own words.
  const empty = repairEmpty({
    status,
    due,
    filtered: isFiltered,
    q,
    anyRepairs: counts.all > 0 || tech !== "all" || problemType !== "all" || customerId !== "",
  });
  const emptyHref =
    empty.action === "new"
      ? "/tickets/new"
      : empty.action === "search"
        ? filterHref({ q: "" })
        : filterHref({ q: "", status: "open", tech: "all", problemType: "all", due: "all" });
  // A Full-view tab's number. A due filter (set from Filters) replaces the
  // status a tab picks, so under one the per-status numbers would not be what
  // the tab opens: then the tabs carry none.
  const fullViewCount = (key: string): number | undefined => {
    if (due !== "all") return undefined;
    if (key === "open") return counts.open;
    if (key === "all") return counts.all;
    if (key === NEEDS_REPLY_FILTER) return counts.needsReply;
    return counts.byStatus[key] ?? 0;
  };

  // ------------------------------------------------------------ Easy mode ---
  // The register-style screen: one primary action, big tabs that carry their
  // counts, one big search, and a picture card per repair. Everything the Full
  // mode board can do is still here: the same filters, saved views, sort and
  // paging, and the bulk actions stay in Full mode.
  if (simple) {
    // A page number past the end (an old link, a list that shrank) lands on the
    // last page that exists instead of an empty list that says "no repairs".
    if (tickets.length === 0 && total > 0 && page > 1) redirect(pageHref(pageCount));

    const easyViews = repairViews(statuses);
    const from = (page - 1) * PAGE_SIZE + 1;
    const clearHref = filterHref({ q: "", status: "open", tech: "all", problemType: "all", due: "all" });

    // The view tabs are drawn once and shared by the ordinary Easy list and the
    // pickup counter below, so the two can never offer different tabs.
    //
    // The working views (Open jobs, Ready for pickup, Needs reply, Overdue, All)
    // are tabs; the shop's other statuses sit behind one Status pill after them,
    // so the row fits a laptop instead of hiding its last tabs and Save view
    // behind the fade. Status and Save view stay put while a phone scrolls the tabs.
    const workingViews = easyViews.filter((view) => !view.id.startsWith("status:"));
    const statusViews = easyViews.filter((view) => view.id.startsWith("status:"));
    const easyTabs = (
      <div className="flex items-start gap-1">
        <RevealActiveTab>
          <FilterTabs
            aria-label="Repair views"
            className="min-w-0"
            tabs={[
              ...workingViews.map((view) => ({
                label: view.label,
                href: filterHref(viewPatch(view, due)),
                active: viewIsActive(view, { status, due }),
                count: viewCount(view, counts),
              })),
              ...savedViews.map((view) => ({
                label: view.name,
                href: savedViewHref("/tickets", view.query),
                active: view.query === currentQuery,
              })),
            ]}
          />
        </RevealActiveTab>
        <StatusViewMenu
          options={statusViews.map((view) => ({
            label: view.label,
            href: filterHref(viewPatch(view, due)),
            active: viewIsActive(view, { status, due }),
            count: viewCount(view, counts),
          }))}
          footer={role === "OWNER" ? { label: "Import old repairs", href: "/tickets/import" } : undefined}
        />
        <div className="ml-1 flex h-10 shrink-0 items-center">
          <SavedViewsControl
            path="/tickets"
            views={savedViews}
            builtIn={easyViews.map((view) => ({
              label: view.label,
              query: normalizeViewQuery(
                new URLSearchParams({ status: view.status, ...(view.due ? { due: view.due } : {}) }).toString(),
              ),
            }))}
          />
        </div>
      </div>
    );

    // Ready for pickup is the moment a customer collects a device: a pickup
    // counter instead of the list (cards with the money and one big button).
    if (showMoney && isPickupView({ status, due })) {
      const cards = await loadPickupCards({ shopId, tickets, readyStatus: status });
      return (
        <PickupCounter
          cards={cards}
          now={now}
          timeZone={timeZone}
          total={total}
          q={q}
          tabs={easyTabs}
          actions={viewActions("list", total === 0 && empty.action === "new")}
          searchFields={pickupSearchFields(filters)}
          clearHref={filterHref({ q: "" })}
          repairsHref={clearHref}
          showTotals={pageCount <= 1}
          pager={
            <RepairPager
              page={page}
              pageCount={pageCount}
              from={from}
              to={Math.min(page * PAGE_SIZE, total)}
              total={total}
              previousHref={pageHref(page - 1)}
              nextHref={pageHref(page + 1)}
            />
          }
        />
      );
    }

    return (
      <div className="flex flex-col gap-3 sm:gap-5">
        <PageHeader
          title={<AreaName href="/tickets" fallback="Repairs" />}
          description={boardSummary({ open: counts.open, ready: statusRows.reduce((sum, row) => sum + (isReadyForPickup(row.status) ? row._count._all : 0), 0), late: overdueCount })}
          actions={viewActions("list", total === 0 && empty.action === "new")}
        />

        <div className="flex flex-col gap-3">
          <TicketToolbar
            simple
            values={filters}
            problemTypes={problems.map((p) => p.problemType)}
            techs={techs}
          />
          {easyTabs}
          {searchAll}
        </div>

        {tickets.length === 0 ? (
          <Card className="rounded-xl shadow-none">
            <RepairListEmpty empty={empty} href={emptyHref} big />
          </Card>
        ) : (
          <div className="flex flex-col gap-5">
            <RecordGrid>
              {tickets.map((ticket) => (
                <li key={ticket.id}>
                  <RepairCard
                    now={now}
                    timeZone={timeZone}
                    className="h-full"
                    repair={{
                      ...ticket,
                      needsReply: needsReply.has(ticket.id),
                      checklist: checklistProgress(parseChecklist(ticket.checklist)),
                    }}
                  />
                </li>
              ))}
            </RecordGrid>
            <RepairPager
              page={page}
              pageCount={pageCount}
              from={from}
              to={Math.min(page * PAGE_SIZE, total)}
              total={total}
              previousHref={pageHref(page - 1)}
              nextHref={pageHref(page + 1)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={<AreaName href="/tickets" fallback="Repairs" />}
        actions={viewActions("list", total === 0 && empty.action === "new")}
      />

      <div className="flex flex-col gap-3">
        {/*
          The built-in views, then this user's saved ones, in one strip. A
          saved view IS a view — rendering it as a different kind of control
          would say it was a different kind of thing.
        */}
        <RevealActiveTab>
          <FilterTabs
            aria-label="Ticket views"
            tabs={[
              ...views.map((view) => ({
                label: view.label,
                href: filterHref({ status: view.key }),
                active: status === view.key,
                count: fullViewCount(view.key),
              })),
              ...savedViews.map((view) => ({
                label: view.name,
                href: savedViewHref("/tickets", view.query),
                active: view.query === currentQuery,
              })),
            ]}
            trailing={
              <SavedViewsControl
                path="/tickets"
                views={savedViews}
                builtIn={views.map((view) => ({
                  label: view.label,
                  query: normalizeViewQuery(
                    new URLSearchParams(
                      view.key ? { status: view.key } : {},
                    ).toString(),
                  ),
                }))}
              />
            }
          />
        </RevealActiveTab>

        {/*
          One row of controls, not three. Due and Tech moved into the Filters
          dialog — they are the axes you set occasionally, and the button
          carries a count so a filter set from in there can never be invisible.
        */}
        <TicketToolbar
          values={filters}
          problemTypes={problems.map((p) => p.problemType)}
          techs={techs}
        />
        {searchAll}
      </div>

      {/*
        The selection covers the table and the bar together. Ids are the rows
        as rendered, in render order — the primitive prunes anything that
        leaves the list and reads shift-click ranges out of this array.
      */}
      <SelectionScope ids={tickets.map((ticket) => ticket.id)}>
        {tickets.length === 0 ? (
          <Card>
            <RepairListEmpty empty={empty} href={emptyHref} />
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            {/*
              CARDS, NOT A TABLE.
              ------------------------------------------------------------
              This screen was a seven-column table under five rows of
              controls, and the owner's verdict on it was "complicated" —
              the second time a dense grid has been rejected here.

              A repair queue is not a spreadsheet. The question a front desk
              actually asks it is "what is on the bench and what is late",
              and a card answers that in one glance: whose it is, what it is,
              how it is going, who has it. The status is a word with a dot
              in the corner of the card.

              The table has not been thrown away — it is the right shape for
              money, and the invoice and quote lists keep it.
            */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {tickets.map((ticket) => (
                <TicketCard
                  key={ticket.id}
                  now={now}
                  timeZone={timeZone}
                  ticket={{
                    ...ticket,
                    needsReply: needsReply.has(ticket.id),
                    checklist: checklistProgress(parseChecklist(ticket.checklist)),
                  }}
                  selectSlot={
                    <SelectCard
                      id={ticket.id}
                      label={`ticket #${ticket.number}`}
                      /*
                        Hidden until you hover, focus into the card, or have
                        already chosen something — so a queue you are only
                        reading stays a queue, and only turns into a list of
                        checkboxes once you start picking.
                      */
                      className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 has-[[data-state=checked]]:opacity-100"
                    />
                  }
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="rf-num text-caption font-medium text-muted-foreground">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of{" "}
                {total}
              </p>
              <div className="flex items-center gap-1.5">
                <Button asChild={page > 1} size="sm" variant="outline" disabled={page <= 1}>
                  {page > 1 ? (
                    <Link href={pageHref(page - 1)}>
                      <ACTIONS.back />
                      Previous
                    </Link>
                  ) : (
                    <span>
                      <ACTIONS.back />
                      Previous
                    </span>
                  )}
                </Button>
                <span className="rf-num px-1 text-caption font-medium text-muted-foreground">
                  {page} / {pageCount}
                </span>
                <Button
                  asChild={page < pageCount}
                  size="sm"
                  variant="outline"
                  disabled={page >= pageCount}
                >
                  {page < pageCount ? (
                    <Link href={pageHref(page + 1)}>
                      Next
                      <ACTIONS.next />
                    </Link>
                  ) : (
                    <span>
                      Next
                      <ACTIONS.next />
                    </span>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {role === "OWNER" ? (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            <Link href="/tickets/import" className="font-medium underline-offset-4 hover:text-foreground hover:underline">
              Import old repairs
            </Link>
          </p>
        ) : null}

        <BulkBar noun="ticket">
          <TicketBulkActions techs={techs} statuses={statuses} />
        </BulkBar>
      </SelectionScope>
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * What the toolbar's Filters dialog offers, in both views: the shop's active
 * people (Tech) and every problem type its repairs have used.
 */
function loadToolbarLookups(shopId: string) {
  return Promise.all([
    db.user.findMany({
      where: { shopId, active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.ticket.findMany({
      where: { shopId },
      distinct: ["problemType"],
      orderBy: { problemType: "asc" },
      select: { problemType: true },
    }),
  ]).then(([techs, problems]) => ({ techs, problems }));
}

/**
 * An empty Repairs list, in either mode: the welcome's "Check in your first
 * repair" is the big primary button (the header's New repair has stepped back),
 * anything else (a search or a tab with nothing in it) is one outline button
 * that widens the view again.
 */
function RepairListEmpty({ empty, href, big = false }: { empty: RepairEmpty; href: string; big?: boolean }) {
  return empty.action === "new" ? (
    <EmptyState icon={ICONS.ticket} title={empty.title} hint={empty.hint} actionLabel={empty.label} actionHref={href} />
  ) : (
    <EmptyState
      icon={ICONS.ticket}
      title={empty.title}
      hint={empty.hint}
      action={
        <Button asChild variant="outline" size={big ? "lg" : "default"}>
          <Link href={href}>{empty.label}</Link>
        </Button>
      }
    />
  );
}
