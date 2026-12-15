import type { Metadata } from "next";
import Link from "next/link";

import { ReorderForm } from "@/components/suppliers/reorder-form";
import { Button } from "@/components/ui/button";
import { HOME_ART } from "@/components/counter/home-art";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ACTIONS } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth";
import { loadReorderPlan } from "@/lib/suppliers/reorder-data";

export const metadata: Metadata = { title: "Reorder · Repairs helper" };
export const dynamic = "force-dynamic";

/**
 * Reorder low stock by supplier: every product at or below its reorder point,
 * with today's prices and stock from the connected suppliers, grouped into one
 * draft order per supplier. Owner only, like the rest of purchasing.
 */
export default async function ReorderPage() {
  const { shopId } = await requireRole("OWNER");
  const plan = await loadReorderPlan(shopId);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Reorder"
        description={
          plan.alreadyOrdered > 0
            ? `${plan.alreadyOrdered} more ${plan.alreadyOrdered === 1 ? "is" : "are"} low but already on an open order.`
            : "Low stock, with your suppliers' prices, turned into draft orders."
        }
        breadcrumbs={[{ label: "Stock", href: "/inventory" }, { label: "Reorder" }]}
        actions={
          <Button variant="outline" asChild>
            <Link href="/inventory/find-part">
              <ACTIONS.search />
              Find a part
            </Link>
          </Button>
        }
      />
      <ReorderForm
        items={plan.items}
        empty={
          <Card>
            <EmptyState
              picture={HOME_ART.allClear}
              photo="parts-bin"
              title="Nothing needs reordering"
              hint="Products at or below their reorder point show up here."
              actionLabel="See stock"
              actionHref="/inventory"
            />
          </Card>
        }
      />
    </div>
  );
}
