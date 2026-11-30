import { calcTotals, formatBps, formatCents } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ICONS } from "@/components/ui/icons";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TBody, THead, Th, Td } from "@/components/ui/table";
import { AddChargeButton, EditChargeButton, type ProductOption } from "./charge-dialog";
import { ChargeRemoveButton } from "./charge-remove-button";
import { EMPTY_IN_CARD } from "./job-tile";

export type ChargeRow = {
  id: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxable: boolean;
  invoiceId: string | null;
  invoice: { number: number } | null;
};

/**
 * Parts and labour on the ticket.
 *
 * A charge becomes read-only the moment it lands on an invoice — editing it
 * here afterwards would silently desync the ticket from a document the customer
 * may already be holding. The invoice is the place to change it.
 */
export function ChargesCard({
  ticketId,
  charges,
  products,
  taxRateBps,
  warranty = false,
  easy = false,
}: {
  ticketId: string;
  charges: ChargeRow[];
  products: ProductOption[];
  taxRateBps: number;
  /** Warranty job: new charges start at $0, since the work is already paid for. */
  warranty?: boolean;
  /** Easy mode: each charge is a big row (what, how many at what price, the line total) instead of a table. */
  easy?: boolean;
}) {
  const totals = calcTotals(charges, taxRateBps);
  const uninvoiced = charges.filter((charge) => charge.invoiceId === null);
  const uninvoicedTotals = calcTotals(uninvoiced, taxRateBps);

  return (
    <Card>
      <CardHeader
        icon={ICONS.invoice}
        title="Charges"
        action={
          <AddChargeButton ticketId={ticketId} products={products} warranty={warranty} />
        }
      />

      <CardContent className="px-0 py-0">
        {charges.length === 0 ? (
          <EmptyState
            className={EMPTY_IN_CARD}
            icon={ICONS.invoice}
            title="No charges yet"
            hint="Parts and labour added here become the lines on this repair's invoice."
          />
        ) : easy ? (
          <ul className="divide-y divide-border">
            {charges.map((charge) => (
              <li key={charge.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[14px] text-foreground">{charge.description}</span>
                  <span className="text-label text-muted-foreground">
                    {charge.quantity} × {formatCents(charge.unitPriceCents)}
                    {!charge.taxable ? " · No tax" : ""}
                    {charge.invoice ? ` · On invoice #${charge.invoice.number}` : ""}
                  </span>
                </div>
                <span className="rf-num text-[14px] font-semibold">
                  {formatCents(charge.quantity * charge.unitPriceCents)}
                </span>
                {charge.invoiceId === null ? (
                  <div className="flex shrink-0 gap-1">
                    <EditChargeButton ticketId={ticketId} products={products} charge={charge} />
                    <ChargeRemoveButton chargeId={charge.id} description={charge.description} />
                  </div>
                ) : (
                  <span className="shrink-0 text-sm text-muted-foreground">Locked</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Description</Th>
                <Th className="w-14 text-right">Qty</Th>
                <Th className="w-24 text-right">Unit</Th>
                <Th className="w-24 text-right">Total</Th>
                <Th className="w-20" />
              </tr>
            </THead>
            <TBody>
              {charges.map((charge) => (
                <tr key={charge.id} className="border-b border-border">
                  <Td className="whitespace-normal">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-foreground">{charge.description}</span>
                      {!charge.taxable ? (
                        <Badge variant="secondary">No tax</Badge>
                      ) : null}
                      {charge.invoice ? (
                        <Badge variant="outline">
                          Invoice #{charge.invoice.number}
                        </Badge>
                      ) : null}
                    </div>
                  </Td>
                  <Td className="text-right tabular-nums text-muted-foreground">
                    {charge.quantity}
                  </Td>
                  <Td className="text-right tabular-nums text-muted-foreground">
                    {formatCents(charge.unitPriceCents)}
                  </Td>
                  <Td className="text-right font-medium tabular-nums">
                    {formatCents(charge.quantity * charge.unitPriceCents)}
                  </Td>
                  <Td className="text-right">
                    {charge.invoiceId === null ? (
                      <div className="flex justify-end gap-0.5">
                        <EditChargeButton
                          ticketId={ticketId}
                          products={products}
                          charge={charge}
                        />
                        <ChargeRemoveButton chargeId={charge.id} description={charge.description} />
                      </div>
                    ) : (
                      <span className="text-xs text-faint-foreground">Locked</span>
                    )}
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </CardContent>

      {charges.length > 0 ? (
        <div className={easy ? "flex flex-col gap-1 border-t border-border px-4 py-3 text-[14px]" : "flex flex-col gap-1 border-t border-border px-4 py-3 text-sm"}>
          <TotalRow label="Subtotal" value={formatCents(totals.subtotalCents)} />
          <TotalRow
            label={`Tax (${formatBps(taxRateBps)})`}
            value={formatCents(totals.taxCents)}
          />
          <TotalRow
            label="Total"
            value={formatCents(totals.totalCents)}
            emphasis
          />
          {uninvoiced.length > 0 && uninvoiced.length < charges.length ? (
            <TotalRow
              label={`Not yet invoiced (${uninvoiced.length})`}
              value={formatCents(uninvoicedTotals.totalCents)}
              muted
            />
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function TotalRow({
  label,
  value,
  emphasis,
  muted,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={
        emphasis
          ? "mt-1 flex items-center justify-between border-t border-border pt-2 font-semibold text-foreground"
          : muted
            ? "flex items-center justify-between text-xs text-muted-foreground"
            : "flex items-center justify-between text-muted-foreground"
      }
    >
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
