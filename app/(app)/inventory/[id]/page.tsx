import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { History, Tag } from "lucide-react";

import { initials } from "@/components/customers/format";
import { AdjustStockDialog } from "@/components/inventory/adjust-stock-dialog";
import { FlashToast } from "@/components/inventory/flash-toast";
import {
  deltaClass,
  marginPct,
  signedQty,
  splitReason,
  STOCK_META,
  STOCK_REASON_META,
  stockStatus,
} from "@/components/inventory/format";
import { ReorderPointEditor } from "@/components/inventory/reorder-point-editor";
import { SerialsCard, type SerialRow } from "@/components/inventory/serials-card";
import { StockBadge } from "@/components/inventory/stock-badge";
import { ProductPhotoEditor } from "@/components/inventory/product-photo-editor";
import { ProductImage } from "@/components/inventory/product-image";
import { PRODUCT_IMAGE_SELECT } from "@/lib/inventory/product-images";
import { StatusPill } from "@/components/ui/badge";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { Breadcrumbs, ShortLabel } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { TBody, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatInstant } from "@/lib/inventory/dates";
import { shopZone } from "@/lib/inventory/shop-zone";
import { formatCents } from "@/lib/money";
import { canSeeMoney } from "@/lib/money-access";
import { readUiPrefs } from "@/lib/prefs";

const RECENT = 10;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { shopId } = await requireUser();
  const { id } = await params;

  const product = await db.product.findFirst({
    where: { id, shopId },
    select: { name: true },
  });

  return { title: product ? `${product.name} · Repairs helper` : "Product · Repairs helper" };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ flash?: string }>;
}) {
  const { shopId, role } = await requireUser();
  const [{ id }, { flash }, prefs, zone] = await Promise.all([params, searchParams, readUiPrefs(), shopZone(shopId)]);
  const showCost = role === "OWNER";
  // A technician sees what is on the shelf, never what it sells for or who bought it for how much.
  const showMoney = canSeeMoney(role);
  const easy = prefs.simple;
  // Every time on this page is the shop's wall clock, never the server's.
  const formatDateTime = (value: Date | null | undefined) => formatInstant(value, zone);

  // Scoped by shopId, so a guessed id from another tenant 404s instead of
  // leaking a row.
  const product = await db.product.findFirst({
    where: { id, shopId },
    select: {
      id: true,
      name: true,
      sku: true,
      upc: true,
      description: true,
      category: true,
      priceCents: showMoney,
      costCents: showCost,
      taxable: true,
      stockQty: true,
      lowStockAt: true,
      reorderQty: true,
      serialized: true,
      vendorSku: true,
      vendor: { select: { id: true, name: true } },
      active: true,
      catalogImage: true,
      createdAt: true,
      updatedAt: true,
      attachments: PRODUCT_IMAGE_SELECT,
    },
  });
  if (!product) notFound();

  const [adjustments, sales, serials] = await Promise.all([
    db.stockAdjustment.findMany({
      where: { shopId, productId: product.id },
      orderBy: { createdAt: "desc" },
      take: RECENT,
      select: {
        id: true,
        delta: true,
        reason: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    // InvoiceLine carries no shopId of its own — reached through its invoice,
    // which does.
    !showMoney ? Promise.resolve([]) : db.invoiceLine.findMany({
      where: { productId: product.id, invoice: { shopId } },
      orderBy: { invoice: { createdAt: "desc" } },
      take: RECENT,
      select: {
        id: true,
        quantity: true,
        unitPriceCents: true,
        invoice: {
          select: { id: true, number: true, createdAt: true, status: true },
        },
      },
    }),
    // Only serialized products have units; everything else skips the query.
    product.serialized
      ? db.productSerial.findMany({
          where: { shopId, productId: product.id },
          orderBy: [{ status: "asc" }, { serial: "asc" }],
          select: {
            id: true,
            serial: true,
            status: true,
            receivedAt: true,
            soldAt: true,
            notes: true,
            invoiceLine: {
              select: {
                invoice: {
                  select: {
                    id: true,
                    number: true,
                    customer: { select: { firstName: true, lastName: true, businessName: true } },
                  },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const serialRows: SerialRow[] = serials.map((unit) => ({
    id: unit.id,
    serial: unit.serial,
    status: unit.status,
    receivedLabel: formatDateTime(unit.receivedAt),
    soldLabel: unit.soldAt ? formatDateTime(unit.soldAt) : null,
    notes: unit.notes,
    invoice: unit.invoiceLine?.invoice ? { id: unit.invoiceLine.invoice.id, number: unit.invoiceLine.invoice.number } : null,
    soldTo: buyerName(unit.invoiceLine?.invoice?.customer ?? null),
  }));

  const inStockSerials = serials
    .filter((unit) => unit.status === "IN_STOCK")
    .map((unit) => ({ id: unit.id, serial: unit.serial }));

  const status = stockStatus(product);
  const meta = STOCK_META[status];
  const margin = showCost ? marginPct(product.priceCents ?? 0, product.costCents ?? null) : null;
  const soldQty = sales.reduce((sum, line) => sum + line.quantity, 0);
  const photoUrl = product.attachments[0] ? `/files/${product.attachments[0].id}` : null;

  return (
    <div className="flex flex-col gap-6">
      <FlashToast flash={flash} />

      <div className="flex flex-col gap-1">
        {/* Easy mode has the top bar's Back; the trail is only for the dense layout. */}
        {easy ? null : (
          <Breadcrumbs
            className="pb-1.5"
            items={[
              { label: "Stock", href: "/inventory" },
              { label: product.name },
            ]}
          />
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:rounded-2xl sm:border sm:border-border sm:bg-surface sm:p-5 sm:shadow-xs">
          <div className="flex min-w-0 items-center gap-4">
            <ProductImage
              productId={product.id}
              name={product.name}
              category={product.category}
              catalogImage={product.catalogImage}
              imageUrl={photoUrl}
              className="size-14 shrink-0 border sm:size-16"
              sizes="64px"
            />
            <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-title font-bold leading-tight tracking-tight text-foreground">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StockBadge product={product} />
              {product.category ? <Chip icon={Tag}>{product.category}</Chip> : null}
              {/* Retired-from-the-catalogue is a status, so it gets the pill
                  rather than blending in with the grey fact-tags beside it. */}
              {!product.active ? (
                <StatusPill tone="neutral" label="Inactive" />
              ) : null}
              {product.serialized ? (
                <Chip icon={ICONS.serial}>Serialized</Chip>
              ) : null}
              {product.vendor ? (
                <Chip icon={ICONS.vendor}>{easy ? `From ${product.vendor.name}` : product.vendor.name}</Chip>
              ) : null}
              {!product.taxable ? <Chip>Non-taxable</Chip> : null}
            </div>
            </div>
          </div>

          <div data-action-row="" className="flex min-w-0 flex-wrap items-center gap-2.5 sm:justify-end">
            {/* Labels print the price and the edit form holds price and cost: money pages. */}
            {showMoney ? (
              <>
                <Button variant="outline" asChild>
                  <Link href={`/print/labels/${product.id}`}>
                    <ACTIONS.print />
                    <ShortLabel short="Labels">{easy ? "Shelf labels" : "Print labels"}</ShortLabel>
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/inventory/${product.id}/edit`}>
                    <ACTIONS.edit />
                    Edit
                  </Link>
                </Button>
              </>
            ) : null}
            {showCost ? (
              // Parts suppliers (lib/suppliers): today's price and stock for this part.
              <Button variant="outline" asChild>
                <Link href={`/inventory/find-part?productId=${product.id}`}>
                  <ACTIONS.search />
                  <ShortLabel short={easy ? "Suppliers" : "Prices"}>{easy ? "Check suppliers" : "Supplier prices"}</ShortLabel>
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Key facts first: Details on the left, Stock then the photo box on the
          right (on a phone: Stock, Details, photo). The photo box sits under
          Stock in the 1fr row, so it never pulls the two apart. */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        {/* ------------------------------------------------------ stock --- */}
        <Card className="lg:col-start-3 lg:row-start-1">
          <CardHeader>
            <CardTitle>Stock</CardTitle>
            <CardDescription>What&rsquo;s on the shelf right now.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-1.5 py-1">
              <span
                className={cn(
                  "text-[28px] font-bold leading-none tabular-nums tracking-tight",
                  meta.text,
                )}
              >
                {product.stockQty}
              </span>
              <span className="text-label font-medium text-muted-foreground">
                {status === "untracked" ? "not stock-tracked" : "on hand"}
              </span>
            </div>

            <AdjustStockDialog
              productId={product.id}
              productName={product.name}
              stockQty={product.stockQty}
              serialized={product.serialized}
              serials={inStockSerials}
              trigger={
                <Button variant="soft" size="lg" className="w-full">
                  <ICONS.stockMove />
                  {easy ? "Change stock" : "Adjust stock"}
                </Button>
              }
            />

            <div className="border-t border-border pt-4">
              <ReorderPointEditor
                productId={product.id}
                lowStockAt={product.lowStockAt}
              />
            </div>
          </CardContent>
        </Card>

        {/* ------------------------------------------------------- info --- */}
        <Card className="lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {showMoney || showCost ? (
            <div className="grid grid-cols-2 gap-5 border-b border-border pb-5 sm:grid-cols-3">
              {showMoney ? <Stat label="Price" value={formatCents(product.priceCents ?? 0)} big /> : null}
              {showCost ? (
                <Stat
                  label="Cost"
                  value={
                    product.costCents == null ? "Not set" : formatCents(product.costCents)
                  }
                  big
                />
              ) : null}
              {showCost ? (
                <Stat label="Margin" value={margin == null ? "Not known" : `${margin}%`} big />
              ) : null}
            </div>
            ) : null}

            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
              <Stat label="SKU" value={product.sku ?? "None"} mono={Boolean(product.sku)} />
              <Stat label="UPC" value={product.upc ?? "None"} mono={Boolean(product.upc)} />
              <Stat label="Category" value={product.category ?? "Uncategorised"} />
              <Stat label="Taxable" value={product.taxable ? "Yes" : "No"} />
              <Stat label={easy ? "Supplier" : "Vendor"} value={product.vendor?.name ?? "None"} />
              <Stat label={easy ? "Their part number" : "Vendor SKU"} value={product.vendorSku ?? "None"} mono={Boolean(product.vendorSku)} />
              <Stat
                label={easy ? "Usually order" : "Reorder qty"}
                value={product.reorderQty == null ? "Auto" : String(product.reorderQty)}
              />
              <Stat label="Added" value={formatDateTime(product.createdAt)} />
              <Stat label="Last edited" value={formatDateTime(product.updatedAt)} />
            </div>

            {product.description ? (
              <div className="flex flex-col gap-1.5 border-t border-border pt-5">
                <span className="text-label font-semibold text-muted-foreground">
                  Description
                </span>
                <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-foreground">
                  {product.description}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* ------------------------------------------------------ photo --- */}
        <Card className="lg:col-start-3 lg:row-start-2 lg:self-start">
          <CardHeader><CardTitle>Product photo</CardTitle></CardHeader>
          <CardContent>
            <ProductPhotoEditor
              compact
              productId={product.id}
              name={product.name}
              category={product.category}
              catalogImage={product.catalogImage}
              imageUrl={photoUrl}
              pictureHref={`/inventory/${product.id}/edit`}
            />
          </CardContent>
        </Card>
      </div>

      {product.serialized ? (
        <SerialsCard productId={product.id} serials={serialRows} />
      ) : null}

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-2">
        {/* ------------------------------------------------ adjustments --- */}
        <Card>
          <CardHeader>
            <CardTitle>Stock history</CardTitle>
            <CardDescription>
              The last {RECENT} adjustments, newest first.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0 py-0">
            {adjustments.length === 0 ? (
              <EmptyState
                icon={History}
                title="No adjustments yet"
                hint="Receiving, selling or counting this product will show up here."
              />
            ) : (
              <Table>
                <THead>
                  <Tr>
                    <Th>When</Th>
                    <Th>Who</Th>
                    <Th className="text-right">Change</Th>
                    <Th>Reason</Th>
                  </Tr>
                </THead>
                <TBody>
                  {adjustments.map((row) => (
                    <Tr key={row.id}>
                      <Td className="text-label text-muted-foreground">
                        {formatDateTime(row.createdAt)}
                      </Td>
                      <Td>
                        {row.user ? (
                          <span className="flex items-center gap-2">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent-soft-foreground">
                              {initials(row.user.name)}
                            </span>
                            <span
                              className="max-w-[7rem] truncate text-label font-medium text-muted-foreground"
                              title={row.user.name}
                            >
                              {row.user.name}
                            </span>
                          </span>
                        ) : (
                          <span className="text-label text-faint-foreground">
                            System
                          </span>
                        )}
                      </Td>
                      <Td
                        className={cn(
                          "text-right text-body font-bold tabular-nums",
                          deltaClass(row.delta),
                        )}
                      >
                        {signedQty(row.delta)}
                      </Td>
                      <Td>
                        <ReasonCell reason={row.reason} />
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* ------------------------------------------------------ sales --- */}
        {showMoney ? (
        <Card>
          <CardHeader>
            <CardTitle>Sales history</CardTitle>
            <CardDescription>
              {sales.length === 0
                ? "Invoices that included this product."
                : `${soldQty} sold across the last ${sales.length} invoice${
                    sales.length === 1 ? "" : "s"
                  }.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0 py-0">
            {sales.length === 0 ? (
              <EmptyState
                icon={ICONS.invoice}
                title="Not sold yet"
                hint="Once this product lands on an invoice it'll be listed here."
              />
            ) : (
              <Table>
                <THead>
                  <Tr>
                    <Th>Invoice</Th>
                    <Th>Date</Th>
                    <Th className="text-right">Qty</Th>
                    <Th className="text-right">Price</Th>
                  </Tr>
                </THead>
                <TBody>
                  {sales.map((line) => (
                    <Tr key={line.id}>
                      <Td>
                        <Link
                          href={`/invoices/${line.invoice.id}`}
                          className="font-bold text-accent-soft-foreground tabular-nums hover:underline"
                        >
                          #{line.invoice.number}
                        </Link>
                      </Td>
                      <Td className="text-label text-muted-foreground">
                        {formatDateTime(line.invoice.createdAt)}
                      </Td>
                      <Td className="text-right text-body font-bold tabular-nums text-foreground">
                        {line.quantity}
                      </Td>
                      <Td className="text-right text-label text-muted-foreground tabular-nums">
                        {formatCents(line.unitPriceCents)}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
        ) : null}
      </div>

    </div>
  );
}

// ---------------------------------------------------------------------------

/** "Priscilla A." — who bought a unit, short, from the sale's customer. */
function buyerName(customer: { firstName: string | null; lastName: string | null; businessName: string | null } | null): string | null {
  if (!customer) return null;
  if (customer.businessName?.trim()) return customer.businessName.trim();
  const first = customer.firstName?.trim() ?? "";
  const last = customer.lastName?.trim() ?? "";
  if (!first && !last) return null;
  return last ? `${first} ${last[0]}.`.trim() : first;
}

/**
 * "Received — 2 boxes from Mobilesentrix" reads as a pill plus the note that
 * came with it: the kind is scannable down the column, and the operator's own
 * words stay in their own voice rather than being swallowed by a chip.
 */
function ReasonCell({ reason }: { reason: string }) {
  const { kind, note } = splitReason(reason);

  return (
    <span className="flex min-w-0 items-center gap-2">
      {kind ? (
        <StatusPill
          tone={STOCK_REASON_META[kind].tone}
          label={kind}
          size="sm"
          className="shrink-0"
        />
      ) : null}
      {note ? (
        <span
          // With a pill beside it the note is the aside; on its own — a reason
          // written before the vocabulary existed — it is the whole cell.
          className={cn(
            // A max width rather than `min-w-0`: a table cell is sized by its
            // content, so only a cap stops one long note from widening the
            // column without limit. The note wraps to two lines instead of
            // being cut mid-word at the card edge.
            "line-clamp-2 min-w-[10rem] whitespace-normal text-label",
            kind ? "max-w-[28rem] text-muted-foreground" : "max-w-[32rem] text-foreground",
          )}
          title={note}
        >
          {note}
        </span>
      ) : null}
    </span>
  );
}

function Stat({
  label,
  value,
  big,
  mono,
}: {
  label: string;
  value: string;
  big?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-label font-semibold text-muted-foreground">
        {label}
      </span>
      <span
        className={cn(
          "font-bold text-foreground tabular-nums",
          // A long supplier or part number gets a second line at tablet width rather than an ellipsis.
          big ? "truncate text-[22px] leading-tight" : "line-clamp-2 text-body [overflow-wrap:anywhere]",
          mono && "font-mono text-[14px]",
        )}
      >
        {value}
      </span>
    </div>
  );
}
