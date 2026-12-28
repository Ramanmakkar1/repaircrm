import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";

import { formatDistanceToNow } from "date-fns";
import { ChevronDown } from "lucide-react";

import { LeadCards } from "@/components/customers/lead-cards";
import { EmbedSnippet } from "@/components/leads/embed-snippet";
import { SplitformsCard } from "@/components/leads/splitforms-card";
import { readSplitforms } from "@/lib/splitforms";
import {
  LEAD_STATUSES,
  LEAD_STATUS_META,
  OPEN_LEAD_STATUSES,
  asLeadStatus,
  isFreshLead,
  leadAge,
  messagePreview,
} from "@/components/leads/lead-meta";
import {
  BulkBar,
  SelectAll,
  SelectRow,
  SelectionScope,
} from "@/components/list/selection";
import { LeadBulkActions } from "@/components/leads/lead-bulk-actions";
import { RowLink } from "@/components/list/row-link";
import { SavedViewsControl } from "@/components/list/saved-views";
import { listSavedViews } from "@/lib/saved-views-query";
import { normalizeViewQuery, savedViewHref } from "@/lib/saved-views";
import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { ListSearch } from "@/components/inventory/list-search";
import { leadIdsByPhone, phoneQueryDigits } from "@/lib/customers/phone-search";
import { PageHeader, ShortLabel } from "@/components/ui/page-header";
import { TBody, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/comms";
import { db } from "@/lib/db";
import { readUiPrefs } from "@/lib/prefs";
import { loadShopZone } from "@/lib/dashboard/shop-zone";

export const metadata: Metadata = { title: "Enquiries · Repairs helper" };

// Reads live shop data on every request; nothing here is safe to prerender.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

function one(value: string | string[] | undefined, fallback: string): string {
  if (Array.isArray(value)) return value[0] ?? fallback;
  return value ?? fallback;
}

/** A view with the search it is showing: switching tabs keeps what was typed. */
function leadsHref(status: string, q: string): string {
  const params = new URLSearchParams();
  if (status !== "open") params.set("status", status);
  if (q) params.set("q", q);
  const search = params.toString();
  return search ? `/leads?${search}` : "/leads";
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { shopId, role } = await requireUser();
  const [params, prefs, zone] = await Promise.all([searchParams, readUiPrefs(), loadShopZone(shopId)]);
  // Easy mode (the default) is a wall of big enquiry cards; Full mode keeps the table and bulk actions.
  const easy = prefs.simple;

  /*
    This user's saved filters for this screen. `currentQuery` is normalised the
    same way a stored one is — sorted, paging stripped — so a saved view lights
    up whether you clicked its tab or rebuilt the same filter by hand.
  */
  const savedViews = await listSavedViews("/leads");
  const currentQuery = normalizeViewQuery(
    new URLSearchParams(
      Object.entries(params).flatMap(([key, value]) =>
        typeof value === "string" ? [[key, value] as [string, string]] : [],
      ),
    ).toString(),
  );

  // "open" is the default view: NEW + CONTACTED, i.e. everything still owed a
  // phone call. Converted and closed leads are history and stay out of the way.
  const status = one(params.status, "open");

  const where: Prisma.LeadWhereInput = { shopId };
  if (status === "open") {
    where.status = { in: OPEN_LEAD_STATUSES };
  } else if (LEAD_STATUSES.includes(status as never)) {
    where.status = status as Prisma.LeadWhereInput["status"];
  }

  // The search box: a name, an email, words of the message, or a phone number typed any way.
  const q = one(params.q, "").trim().slice(0, 80);
  if (q) {
    const like = { contains: q, mode: "insensitive" as const };
    const digits = phoneQueryDigits(q);
    const byPhone = digits ? await leadIdsByPhone(shopId, digits) : [];
    where.OR = [{ name: like }, { email: like }, { message: like }, ...(byPhone.length ? [{ id: { in: byPhone } }] : [])];
  }

  const [shop, statusRows, leads] = await Promise.all([
    db.shop.findUnique({ where: { id: shopId }, select: { slug: true, settings: true } }),
    // One grouped count feeds every tab — no per-tab query.
    db.lead.groupBy({
      by: ["status"],
      where: { shopId },
      _count: { _all: true },
    }),
    db.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        source: true,
        message: true,
        status: true,
        createdAt: true,
        customerId: true,
        ticketId: true,
      },
    }),
  ]);
  const splitforms = readSplitforms(shop?.settings);

  const counts: Record<string, number> = { open: 0, all: 0 };
  for (const row of statusRows) {
    counts[row.status] = row._count._all;
    counts.all += row._count._all;
    if (OPEN_LEAD_STATUSES.includes(row.status)) counts.open += row._count._all;
  }

  // One clock for the whole render, so two rows drawn a millisecond apart can
  // never disagree about whether a lead is still "fresh".
  const now = new Date();
  const nothingAtAll = counts.all === 0;

  // Every view carries its count: on an inbox that is the whole point — the
  // front desk needs to see that four new enquiries are waiting without
  // clicking into the filter to find out.
  const views = [
    { key: "open", label: "Open" },
    ...LEAD_STATUSES.map((key) => ({ key, label: LEAD_STATUS_META[key].label })),
    { key: "all", label: "All" },
  ];

  const setup = (
    <>
      {/* Splitforms first: it is the recommended way in, and it is the one
          that needs no code on the shop's website. The raw snippet stays for
          anyone who would rather paste HTML. */}
      <SplitformsCard
        isOwner={role === "OWNER"}
        webhookUrl={splitforms ? `${appUrl()}/api/integrations/splitforms/${splitforms.token}` : null}
        hasSecret={Boolean(splitforms?.secret)}
        lastLeadLabel={
          splitforms?.lastLeadAt
            ? formatDistanceToNow(new Date(splitforms.lastLeadAt), { addSuffix: true })
            : null
        }
      />

      <details className="group">
        <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-caption font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
          Or paste our basic form code instead
        </summary>
        <div className="pt-3">
          <EmbedSnippet
            shopSlug={shop?.slug ?? "your-shop"}
            endpoint={`${appUrl()}/api/leads`}
          />
        </div>
      </details>
    </>
  );

  return (
    <div className="flex flex-col gap-3 sm:gap-5">
      <PageHeader
        title="Enquiries"
        description={
          easy
            ? undefined
            : "Every enquiry that hasn't become a customer yet — web forms, phone calls and walk-ins."
        }
        actions={
          // Steps back to an outline while the welcome below carries the one primary.
          easy ? (
            <Button variant={nothingAtAll ? "outline" : "default"} asChild>
              <Link href="/leads/new">
                <ACTIONS.add />
                <ShortLabel short="New">New enquiry</ShortLabel>
              </Link>
            </Button>
          ) : (
            <Button asChild variant={nothingAtAll ? "outline" : "default"}>
              <Link href="/leads/new">
                <ACTIONS.add />
                <ShortLabel short="New">New lead</ShortLabel>
              </Link>
            </Button>
          )
        }
      />

      <ListSearch
        path="/leads"
        query={q}
        keep={{ status: status === "open" ? "" : status }}
        placeholder="Name, phone or what they asked"
        label="Search enquiries"
      />

      <FilterTabs
        aria-label="Lead views"
        tabs={[
          ...views.map((view) => ({
            label: view.label,
            href: leadsHref(view.key, q),
            active: status === view.key,
            count: counts[view.key] ?? 0,
          })),
          ...savedViews.map((view) => ({
            label: view.name,
            href: savedViewHref("/leads", view.query),
            active: view.query === currentQuery,
          })),
        ]}
        trailing={
          <SavedViewsControl
            path="/leads"
            views={savedViews}
            builtIn={views.map((view) => ({
              label: view.label,
              query: normalizeViewQuery(
                new URLSearchParams(
                  view.key === "open" ? {} : { status: view.key },
                ).toString(),
              ),
            }))}
          />
        }
      />

      {easy ? (
        leads.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface">
            <EmptyState
              icon={ICONS.inbound}
              title={nothingAtAll ? "No enquiries yet" : q ? `No enquiries match “${q}”` : "Nothing in this view"}
              hint={
                nothingAtAll
                  ? "Log a phone call or a walk-in here, or connect your website form below so they arrive by themselves."
                  : q ? "Check the spelling, or look in All." : "Try another tab above. The enquiries are all still here."
              }
              action={
                nothingAtAll ? (
                  <Button size="lg" className="pointer-coarse:h-12 pointer-coarse:px-6 pointer-coarse:text-base" asChild>
                    <Link href="/leads/new">
                      <ACTIONS.add />
                      Add your first enquiry
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" size="lg" className="pointer-coarse:h-12 pointer-coarse:px-6 pointer-coarse:text-base" asChild>
                    <Link href={q ? leadsHref(status, "") : "/leads"}>{q ? "Clear search" : "Show open enquiries"}</Link>
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <LeadCards rows={leads} now={now} zone={zone} />
        )
      ) : (
        <>
          {/*
            Selection wraps the table AND the bar: both read the same ids, and the
            provider itself renders no element, so the card stays a direct child of
            the page's flex column.
          */}
          <SelectionScope ids={leads.map((lead) => lead.id)}>
            <Card className="overflow-hidden">
              <CardContent className="px-0 py-0">
                {leads.length === 0 ? (
                  <EmptyState
                    icon={ICONS.inbound}
                    title={nothingAtAll ? "No enquiries yet" : "Nothing in this view"}
                    hint={
                      nothingAtAll
                        ? "Log a phone enquiry, or drop the form below onto your website so the inbox fills itself."
                        : "Try another view — the enquiries are all still here."
                    }
                    action={
                      nothingAtAll ? (
                        <Button asChild>
                          <Link href="/leads/new">
                            <ACTIONS.add />
                            Add your first lead
                          </Link>
                        </Button>
                      ) : (
                        <Button variant="outline" asChild>
                          <Link href="/leads">Show open leads</Link>
                        </Button>
                      )
                    }
                  />
                ) : (
                  <Table>
                    <THead>
                      <Tr>
                        <SelectAll />
                        <Th>Name</Th>
                        <Th>Phone</Th>
                        <Th>Email</Th>
                        <Th>Source</Th>
                        <Th>Enquiry</Th>
                        <Th>Status</Th>
                        <Th className="text-right">Received</Th>
                      </Tr>
                    </THead>
                    <TBody>
                      {leads.map((lead) => {
                        const meta = LEAD_STATUS_META[asLeadStatus(lead.status)];
                        const fresh = isFreshLead(lead, now);

                        return (
                          <RowLink key={lead.id} href={`/leads/${lead.id}`}>
                            <SelectRow id={lead.id} label={lead.name} />
                            <Td>
                              <span className="flex items-center gap-1.5">
                                {/* A NEW lead under a day old. The cheapest possible
                                    "this one is still warm, call them" mark, and it
                                    disappears on its own once the lead is answered
                                    or goes cold. */}
                                {fresh ? (
                                  <span
                                    title="New today — nobody has called them yet"
                                    className="size-[7px] shrink-0 rounded-full bg-accent"
                                  >
                                    <span className="sr-only">New today</span>
                                  </span>
                                ) : null}
                                <Link
                                  href={`/leads/${lead.id}`}
                                  className="block max-w-[180px] truncate font-semibold text-foreground hover:underline"
                                  title={lead.name}
                                >
                                  {lead.name}
                                </Link>
                                {lead.customerId ? (
                                  <span className="shrink-0 rounded-sm bg-chip-accent-bg px-1.5 py-0.5 text-[11.5px] font-semibold leading-none text-chip-accent-fg">
                                    Customer
                                  </span>
                                ) : null}
                                {lead.ticketId ? (
                                  <span className="shrink-0 rounded-sm bg-chip-accent-bg px-1.5 py-0.5 text-[11.5px] font-semibold leading-none text-chip-accent-fg">
                                    Ticket
                                  </span>
                                ) : null}
                              </span>
                            </Td>

                            <Td className={lead.phone ? "rf-num" : "text-faint-foreground"}>
                              {lead.phone ?? "—"}
                            </Td>

                            <Td className={lead.email ? "text-muted-foreground" : "text-faint-foreground"}>
                              <span className="block max-w-[200px] truncate">
                                {lead.email ?? "—"}
                              </span>
                            </Td>

                            <Td className="text-muted-foreground">
                              {lead.source ?? "—"}
                            </Td>

                            <Td className="text-muted-foreground">
                              <span
                                className="block max-w-[280px] truncate"
                                title={lead.message ?? undefined}
                              >
                                {lead.message ? messagePreview(lead.message, 90) : "—"}
                              </span>
                            </Td>

                            <Td>
                              <StatusPill tone={meta.tone} label={meta.label} />
                            </Td>

                            <Td className="rf-num text-right text-caption text-muted-foreground">
                              {leadAge(lead.createdAt, now, zone)}
                            </Td>
                          </RowLink>
                        );
                      })}
                    </TBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <BulkBar noun="lead">
              <LeadBulkActions />
            </BulkBar>
          </SelectionScope>
        </>
      )}

      {/*
        The embed snippet is the whole point of the public endpoint, so it is
        loud while the inbox is empty and quiet — but still findable — once
        leads are arriving. In Easy mode the whole website-form setup is one
        labelled box that is open while there is nothing in the inbox yet.
      */}
      {easy ? (
        <details open={nothingAtAll} className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 text-[14.5px] font-semibold transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Connect your website form
            <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <div className="flex flex-col gap-5 pt-3">{setup}</div>
        </details>
      ) : (
        setup
      )}
    </div>
  );
}
