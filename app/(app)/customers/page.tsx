import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";

import { BigPager } from "@/components/customers/big-pager";
import { CustomerCards } from "@/components/customers/customer-cards";
import { CustomerSearch } from "@/components/customers/customer-search";
import { formatDate, fullName, plural } from "@/components/customers/format";
import { RowLink } from "@/components/list/row-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { TBody, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { customerIdsByPhone, phoneQueryDigits } from "@/lib/customers/phone-search";
import { db } from "@/lib/db";
import { refundAwareTotals } from "@/components/billing/refund-math";
import { formatCents } from "@/lib/money";
import { canSeeMoney } from "@/lib/money-access";
import { readUiPrefs } from "@/lib/prefs";
import { HOME_ART } from "@/components/counter/home-art";

export const metadata: Metadata = { title: "Customers · Repairs helper" };

const PAGE_SIZE = 25;

/** Easy mode buttons: 48px tall, 16px text. */
const BIG_BUTTON = "pointer-coarse:h-12 pointer-coarse:px-6";

/** Repair statuses that mean "no longer on the bench". */
const CLOSED_TICKET_STATUSES = [
  "Resolved",
  "Closed",
  "Completed",
  "Cancelled",
  "Picked Up",
];

/** Invoice statuses that can still carry a balance the customer owes. */
const OWING_INVOICE_STATUSES: Prisma.EnumInvoiceStatusFilter["in"] = [
  "SENT",
  "PARTIAL",
];

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { shopId, role } = await requireUser();
  const [params, prefs] = await Promise.all([searchParams, readUiPrefs()]);
  // Easy mode (the default) is a wall of big customer cards; Full mode keeps the ledger.
  const easy = prefs.simple;

  // Front desk keeps the customer book, so they get the importer too; a tech
  // has no reason to bulk-load customers.
  const canImport = role === "OWNER" || role === "FRONT_DESK";
  // A technician never sees what a customer owes: the balances are not even queried.
  const showMoney = canSeeMoney(role);
  const query = (params.q ?? "").trim();
  const where = await buildWhere(shopId, query);

  // Count first so an out-of-range ?page= clamps to the last real page instead
  // of rendering an "add your first customer" empty state over a full list.
  const total = await db.customer.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1),
  );

  const customers = await db.customer.findMany({
    where,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      businessName: true,
      email: true,
      phone: true,
      mobile: true,
      createdAt: true,
    },
  });

  const ids = customers.map((c) => c.id);

  // Two lean roll-ups over just the 25 rows on screen, rather than a per-row
  // include that would fan out into 25+ queries.
  const [openTicketRows, owingInvoices, lastVisitRows, shopClock] = await Promise.all([
    ids.length
      ? db.ticket.groupBy({
          by: ["customerId"],
          where: {
            shopId,
            customerId: { in: ids },
            status: { notIn: CLOSED_TICKET_STATUSES },
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    showMoney && ids.length
      ? db.invoice.findMany({
          where: {
            shopId,
            customerId: { in: ids },
            status: { in: OWING_INVOICE_STATUSES },
          },
          select: {
            customerId: true,
            taxRateBps: true,
            lines: { select: { quantity: true, unitPriceCents: true, taxable: true } },
            payments: { select: { amountCents: true } },
            refunds: { select: { amountCents: true, status: true } },
          },
        })
      : Promise.resolve([]),
    // "Last repair Sep 30" on the Easy cards: the newest repair each person
    // brought in. Only the Easy list shows it, so the ledger never pays for it.
    easy && ids.length
      ? db.ticket.groupBy({
          by: ["customerId"],
          where: { shopId, customerId: { in: ids } },
          _max: { createdAt: true },
        })
      : Promise.resolve([]),
    // Dates on the cards and in the ledger are the shop's calendar days (Shop.timezone), not the server's.
    db.shop.findUnique({ where: { id: shopId }, select: { timezone: true } }),
  ]);
  const timeZone = shopClock?.timezone ?? null;

  const lastVisits = new Map<string, Date | null>();
  for (const row of lastVisitRows) lastVisits.set(row.customerId, row._max.createdAt);

  const openTickets = new Map<string, number>();
  for (const row of openTicketRows) openTickets.set(row.customerId, row._count._all);

  const balances = new Map<string, number>();
  for (const invoice of owingInvoices) {
    const { balanceCents } = refundAwareTotals(
      invoice.lines,
      invoice.taxRateBps,
      invoice.payments,
      invoice.refunds,
    );
    if (balanceCents > 0) {
      balances.set(
        invoice.customerId,
        (balances.get(invoice.customerId) ?? 0) + balanceCents,
      );
    }
  }

  const firstRow = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(page * PAGE_SIZE, total);

  // Nobody on file yet: the welcome below carries the one big "Add your first
  // customer" button, so the header's add button steps back to an outline.
  const noCustomers = total === 0 && !query;

  if (easy) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
        <PageHeader
          title="Customers"
          description="Find someone by name or phone, or add a new customer."
          actions={
            <Button size="lg" variant={noCustomers ? "outline" : "default"} className={BIG_BUTTON} asChild>
              <Link href="/customers/new">
                <ACTIONS.add />
                Add customer
              </Link>
            </Button>
          }
        />

        <CustomerSearch query={query} large />

        {customers.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface">
            {query ? (
              <EmptyState
                picture={HOME_ART.findCustomer}
                icon={ICONS.customer}
                title={`No customers match “${query}”`}
                hint="Check the spelling, or try just the last digits of their phone. New here? Add them with Add customer."
                action={
                  <Button variant="outline" size="lg" className={BIG_BUTTON} asChild>
                    <Link href="/customers">Clear search</Link>
                  </Button>
                }
              />
            ) : (
              <EmptyState
                picture={HOME_ART.addCustomer}
                icon={ICONS.customer}
                title="No customers yet"
                hint="Add the people you fix things for. Their phone, repairs and invoices then live in one place."
                actionLabel="Add your first customer"
                actionHref="/customers/new"
              />
            )}
          </div>
        ) : (
          <>
            <CustomerCards
              timeZone={timeZone}
              rows={customers.map((customer) => ({
                id: customer.id,
                name: fullName(customer),
                businessName: customer.businessName,
                email: customer.email,
                phone: customer.phone,
                mobile: customer.mobile,
                openRepairs: openTickets.get(customer.id) ?? 0,
                owedCents: balances.get(customer.id) ?? 0,
                lastVisit: lastVisits.get(customer.id) ?? null,
              }))}
            />
            <BigPager
              page={page}
              pageCount={pageCount}
              previousHref={pageHref(query, page - 1)}
              nextHref={pageHref(query, page + 1)}
              summary={`${firstRow}–${lastRow} of ${plural(total, "customer")}`}
            />
          </>
        )}

        {canImport ? (
          <div className="flex justify-center">
            <Button variant="ghost" asChild>
              <Link href="/customers/import">
                <ICONS.importData />
                Import customers from a spreadsheet
              </Link>
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Customers"
        description="Every account the shop has on file, with what they owe and what's open."
        actions={
          <>
            {canImport ? (
              <Button variant="outline" asChild>
                <Link href="/customers/import">
                  <ICONS.importData />
                  Import
                </Link>
              </Button>
            ) : null}
            <Button asChild variant={noCustomers ? "outline" : "default"}>
              <Link href="/customers/new">
                <ACTIONS.add />
                New customer
              </Link>
            </Button>
          </>
        }
      />

      <CustomerSearch query={query} />

      <Card className="overflow-hidden">
        <CardContent className="px-0 py-0">
          {customers.length === 0 ? (
            query ? (
              <EmptyState
                picture={HOME_ART.findCustomer}
                icon={ICONS.customer}
                title={`No customers match “${query}”`}
                hint="Check the spelling, or try a shorter search such as the last digits of their phone."
                action={
                  <Button variant="outline" asChild>
                    <Link href="/customers">Clear search</Link>
                  </Button>
                }
              />
            ) : (
              <EmptyState
                picture={HOME_ART.addCustomer}
                icon={ICONS.customer}
                title="No customers yet"
                hint="Add the people you fix things for. Their phone, repairs and invoices then live in one place."
                actionLabel="Add your first customer"
                actionHref="/customers/new"
              />
            )
          ) : (
            <>
              <Table>
                <THead>
                  <Tr>
                    <Th>Name</Th>
                    <Th>Business</Th>
                    <Th>Phone</Th>
                    <Th>Email</Th>
                    <Th>Customer since</Th>
                    <Th className="text-right">Open</Th>
                    {showMoney ? <Th className="text-right">Balance</Th> : null}
                  </Tr>
                </THead>
                <TBody>
                  {customers.map((customer) => {
                    const open = openTickets.get(customer.id) ?? 0;
                    const balance = balances.get(customer.id) ?? 0;
                    const phone = customer.phone ?? customer.mobile;
                    const name = `${customer.firstName} ${customer.lastName}`.trim();

                    return (
                      <RowLink key={customer.id} href={`/customers/${customer.id}`}>
                        <Td>
                          <Link
                            href={`/customers/${customer.id}`}
                            className="block max-w-[200px] truncate font-semibold text-foreground hover:underline"
                            title={name}
                          >
                            {name}
                          </Link>
                        </Td>

                        <Td className={customer.businessName ? "text-muted-foreground" : "text-faint-foreground"}>
                          <span className="block max-w-[180px] truncate">
                            {customer.businessName ?? "—"}
                          </span>
                        </Td>

                        <Td className={phone ? "rf-num" : "text-faint-foreground"}>
                          {phone ?? "—"}
                        </Td>

                        <Td className={customer.email ? "text-muted-foreground" : "text-faint-foreground"}>
                          <span className="block max-w-[220px] truncate">
                            {customer.email ?? "—"}
                          </span>
                        </Td>

                        <Td className="text-muted-foreground">
                          {formatDate(customer.createdAt, timeZone)}
                        </Td>

                        {/*
                          The two facts that decide whether this row needs a
                          phone call. On a card they were pills; in a ledger
                          they are figures, and a figure that is zero should
                          not be as loud as one that isn't.
                        */}
                        <Td
                          className={cn(
                            "text-right tabular-nums",
                            open > 0
                              ? "font-semibold text-foreground"
                              : "text-faint-foreground",
                          )}
                        >
                          {open > 0 ? open : "—"}
                        </Td>

                        {showMoney ? (
                        <Td
                          className={cn(
                            "text-right tabular-nums",
                            balance > 0
                              ? "font-semibold text-status-overdue-fg"
                              : "text-faint-foreground",
                          )}
                        >
                          {balance > 0 ? formatCents(balance) : "—"}
                        </Td>
                        ) : null}
                      </RowLink>
                    );
                  })}
                </TBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5">
                <p className="rf-num text-caption font-medium text-muted-foreground">
                  {firstRow}–{lastRow} of {plural(total, "customer")}
                </p>
                {pageCount > 1 ? (
                  <div className="flex items-center gap-1.5">
                    <PageLink
                      href={pageHref(query, page - 1)}
                      disabled={page <= 1}
                      label="Previous"
                    >
                      <ACTIONS.back />
                      Previous
                    </PageLink>
                    <span className="rf-num px-1 text-caption font-medium text-muted-foreground">
                      {page} / {pageCount}
                    </span>
                    <PageLink
                      href={pageHref(query, page + 1)}
                      disabled={page >= pageCount}
                      label="Next"
                    >
                      Next
                      <ACTIONS.next />
                    </PageLink>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * Every whitespace-separated token must match at least one field, so
 * "elena marq" finds Elena Marquez while "elena okonkwo" finds nobody.
 *
 * A typed phone number is the exception: it is matched whole, digits to
 * digits, so "5125550178" and "512 555 0178" both find "(512) 555-0178".
 */
async function buildWhere(
  shopId: string,
  query: string,
): Promise<Prisma.CustomerWhereInput> {
  if (!query) return { shopId };

  const phone = phoneQueryDigits(query);
  if (phone) {
    return { shopId, id: { in: await customerIdsByPhone(shopId, phone) } };
  }

  const tokens = query.split(/\s+/).filter(Boolean).slice(0, 5);

  return {
    shopId,
    AND: tokens.map((token) => ({
      OR: [
        { firstName: { contains: token, mode: "insensitive" as const } },
        { lastName: { contains: token, mode: "insensitive" as const } },
        { businessName: { contains: token, mode: "insensitive" as const } },
        { email: { contains: token, mode: "insensitive" as const } },
        { phone: { contains: token, mode: "insensitive" as const } },
        { mobile: { contains: token, mode: "insensitive" as const } },
      ],
    })),
  };
}

function pageHref(query: string, page: number): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/customers?${qs}` : "/customers";
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <Button variant="outline" size="sm" disabled aria-label={label}>
        {children}
      </Button>
    );
  }
  return (
    <Button variant="outline" size="sm" asChild>
      <Link href={href} aria-label={label} scroll={false}>
        {children}
      </Link>
    </Button>
  );
}
