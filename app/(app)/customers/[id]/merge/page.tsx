import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Search, TriangleAlert } from "lucide-react";

import { mergeCustomersAction } from "@/app/(app)/customers/actions";
import { HOME_ART } from "@/components/counter/home-art";
import { customerLabel, fullName } from "@/components/customers/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { InitialsVisual, RecordCard } from "@/components/ui/record-card";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireUser } from "@/lib/auth";
import { loadMergePreview, mergeCandidates } from "@/lib/customers/merge";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/components/billing/format";
import { loadShopZone } from "@/lib/dashboard/shop-zone";

export const metadata: Metadata = { title: "Merge customers · Repairs helper" };

const FIELD_WORDS: Record<string, string> = {
  email: "email",
  phone: "phone",
  mobile: "mobile",
  businessName: "business name",
  address1: "address",
  address2: "address line 2",
  city: "city",
  state: "state",
  postalCode: "postcode",
};

/**
 * Merge a duplicate into this customer: pick the other record, see what
 * moves, confirm (lib/customers/merge.ts). Owner and front desk.
 */
export default async function MergeCustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; with?: string; error?: string }>;
}) {
  const [{ shopId, role }, { id }, query] = await Promise.all([requireUser(), params, searchParams]);
  const zone = await loadShopZone(shopId);
  if (role !== "OWNER" && role !== "FRONT_DESK") redirect(`/customers/${id}`);

  const keep = await db.customer.findFirst({
    where: { id, shopId },
    select: { id: true, firstName: true, lastName: true, businessName: true, email: true, phone: true, mobile: true },
  });
  if (!keep) notFound();

  const name = fullName(keep);
  const q = typeof query.q === "string" ? query.q.slice(0, 100) : "";
  const withId = typeof query.with === "string" ? query.with : "";
  const preview = withId ? await loadMergePreview(shopId, keep.id, withId) : null;
  const base = `/customers/${keep.id}/merge`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <PageHeader
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: name, href: `/customers/${keep.id}` },
          { label: "Merge" },
        ]}
        title="Merge a duplicate"
        description={`Added the same person twice? Pick the other record. Everything on it moves to ${name}, then it is removed.`}
      />

      {query.error === "gone" ? (
        <p role="alert" className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Nothing was merged: one of those records changed. Pick the duplicate again.
        </p>
      ) : null}

      {preview ? (
        <Card>
          <CardHeader
            icon={ICONS.customer}
            title={`Merge the other record into ${name}?`}
            description="Check what moves, then confirm. This can't be undone."
          />
          <CardContent className="flex flex-col gap-4">
            {/* The two records side by side, told apart by how to reach them and
                when each was added: duplicates often share a name exactly. */}
            <div className="flex flex-wrap items-center gap-3">
              <RecordChip record={preview.duplicate} label="Removed" zone={zone} />
              <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
              <RecordChip record={preview.keep} label="Kept" zone={zone} kept />
            </div>

            <div className="flex flex-col gap-1.5">
              <h2 className="text-[14px] font-semibold text-foreground">What moves</h2>
              {preview.moves.length === 0 && !preview.notes && preview.creditCents === 0 ? (
                <p className="text-[14px] text-muted-foreground">Nothing is attached to it. It will just be removed.</p>
              ) : (
                <ul className="flex flex-col gap-1 text-[14px] text-foreground">
                  {preview.moves.map((row) => (
                    <li key={row.part} className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                      {row.label}
                    </li>
                  ))}
                  {preview.notes ? (
                    <li className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                      Their notes, added under {keep.firstName}&apos;s notes
                    </li>
                  ) : null}
                  {preview.creditCents > 0 ? (
                    <li className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                      {formatCents(preview.creditCents)} store credit
                    </li>
                  ) : null}
                </ul>
              )}
              {preview.fills.length > 0 ? (
                <p className="text-[14px] text-muted-foreground">
                  {name} gains the {[...new Set(preview.fills.map((field) => FIELD_WORDS[field]))].join(", ")} it was missing.
                </p>
              ) : null}
            </div>

            <form action={mergeCustomersAction} className="flex flex-wrap gap-2">
              <input type="hidden" name="keepId" value={keep.id} />
              <input type="hidden" name="duplicateId" value={preview.duplicate.id} />
              <SubmitButton className="pointer-coarse:h-12" pendingLabel="Merging…">
                Merge into {name}
              </SubmitButton>
              <Button asChild variant="outline" className="pointer-coarse:h-12">
                <Link href={base}>Pick another</Link>
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Candidates shopId={shopId} keep={keep} q={q} base={base} />
      )}
    </div>
  );
}

function RecordChip({
  record,
  label,
  zone,
  kept = false,
}: {
  record: { firstName: string; lastName: string; businessName: string | null; email: string | null; phone: string | null; mobile: string | null; createdAt: Date };
  label: string;
  zone: string;
  kept?: boolean;
}) {
  const reach = record.mobile || record.phone || record.email;
  return (
    <span className={kept ? "flex flex-col rounded-lg bg-accent-soft px-3 py-2 text-accent-soft-foreground" : "flex flex-col rounded-lg bg-surface-hover px-3 py-2 text-foreground"}>
      <span className="text-[15px] font-semibold">
        {customerLabel(record)} <span className="text-[13px] font-medium opacity-80">· {label}</span>
      </span>
      <span className="text-[13px] opacity-80">
        {[reach, `added ${formatDate(record.createdAt, zone)}`].filter(Boolean).join(" · ")}
      </span>
    </span>
  );
}

async function Candidates({
  shopId,
  keep,
  q,
  base,
}: {
  shopId: string;
  keep: { id: string; lastName: string; email: string | null; phone: string | null; mobile: string | null };
  q: string;
  base: string;
}) {
  const candidates = await mergeCandidates(shopId, keep, q);
  return (
    <div className="flex flex-col gap-3">
      <form action={base} className="flex gap-2" role="search">
        <label htmlFor="merge-q" className="sr-only">
          Find the other record
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="merge-q" name="q" defaultValue={q} placeholder="Name, phone or email" className="h-11 pl-9" />
        </div>
        <Button type="submit" variant="outline" className="h-11">
          Find
        </Button>
      </form>
      <p className="text-[14px] text-muted-foreground">
        {q ? `Records matching “${q}”.` : "Records with the same surname, email or phone."} Choose the one to merge in.
      </p>

      {candidates.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            picture={HOME_ART.findCustomer}
            icon={ICONS.customer}
            title={q ? "No other customer matches" : "No likely duplicates"}
            hint="Search by name, phone or email to find the other record."
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {candidates.map((row) => (
            <li key={row.id}>
              <RecordCard
                href={`${base}?with=${row.id}`}
                visual={<InitialsVisual name={customerLabel(row)} />}
                title={customerLabel(row)}
                subtitle={[row.mobile || row.phone, row.email].filter(Boolean).join(" · ") || "No contact details"}
                trailing={
                  <span className="text-[13px] text-muted-foreground">
                    {row._count.tickets} {row._count.tickets === 1 ? "repair" : "repairs"}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
