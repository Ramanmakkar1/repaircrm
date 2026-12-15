import type { Metadata } from "next";
import Link from "next/link";

import { FindPart, type FindPartContext } from "@/components/suppliers/find-part";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canSeeMoney } from "@/lib/money-access";
import { supplierCoverage } from "@/lib/suppliers/service";

export const metadata: Metadata = { title: "Find a part · Repairs helper" };
export const dynamic = "force-dynamic";

/**
 * Find a part across every connected supplier.
 *
 * Opened from a repair (?ticketId), an estimate (?estimateId), a product
 * (?productId) or Stock; the context decides the main "add" button, and each
 * id is re-read with the session's shopId, so a guessed id from another shop
 * simply opens a plain search.
 */
export default async function FindPartPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ticketId?: string; estimateId?: string; productId?: string }>;
}) {
  const { shopId, role } = await requireUser();
  const params = await searchParams;
  const one = (value: string | undefined) => (typeof value === "string" ? value.slice(0, 60) : "");

  const [ticket, estimate, product, connected] = await Promise.all([
    one(params.ticketId)
      ? db.ticket.findFirst({ where: { id: one(params.ticketId), shopId }, select: { id: true, number: true, asset: { select: { make: true, model: true } } } })
      : null,
    one(params.estimateId) && canSeeMoney(role)
      ? db.estimate.findFirst({ where: { id: one(params.estimateId), shopId }, select: { id: true, number: true } })
      : null,
    one(params.productId) && role === "OWNER"
      ? db.product.findFirst({ where: { id: one(params.productId), shopId }, select: { id: true, name: true } })
      : null,
    db.supplierConnection.count({ where: { shopId, status: { not: "disconnected" } } }),
  ]);
  // A line for each connected supplier the search cannot reach live (no API keys, no price list).
  const coverage = connected > 0 ? await supplierCoverage(shopId) : [];

  const context: FindPartContext = {
    ticket: ticket ? { id: ticket.id, number: ticket.number } : null,
    estimate: estimate ? { id: estimate.id, number: estimate.number } : null,
    product: product ? { id: product.id, name: product.name } : null,
  };
  const initialQuery = (typeof params.q === "string" ? params.q : product?.name ?? [ticket?.asset?.make, ticket?.asset?.model].filter(Boolean).join(" ")).slice(0, 120);

  const description = ticket
    ? `Parts for repair #${ticket.number}: price and stock from your suppliers.`
    : estimate
      ? `Parts for quote #${estimate.number}: price and stock from your suppliers.`
      : product
        ? `Where to buy ${product.name}: price and stock from your suppliers.`
        : "Price and stock from your suppliers, in one search.";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Find a part"
        description={description}
        breadcrumbs={[{ label: "Stock", href: "/inventory" }, { label: "Find a part" }]}
        actions={
          role === "OWNER" ? (
            <Button variant="outline" asChild>
              <Link href="/settings/integrations/suppliers">
                <ICONS.vendor />
                Suppliers
              </Link>
            </Button>
          ) : null
        }
      />
      <FindPart
        context={context}
        initialQuery={initialQuery}
        isOwner={role === "OWNER"}
        canMoney={canSeeMoney(role)}
        connected={connected}
        coverage={coverage}
      />
    </div>
  );
}
