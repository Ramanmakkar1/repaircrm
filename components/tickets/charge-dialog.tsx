"use client";

import * as React from "react";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ACTIONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  addChargeAction,
  updateChargeAction,
} from "@/app/(app)/tickets/actions";
import { EMPTY_STATE, type ActionState } from "./action-state";
import { priceProblem } from "@/lib/number-input";

export type ProductOption = {
  id: string;
  name: string;
  priceCents: number;
  taxable: boolean;
};

export type ChargeDraft = {
  id: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxable: boolean;
};

const dollars = (cents: number) => (cents / 100).toFixed(2);

/**
 * Add or edit one labour/parts line.
 *
 * Picking a product prefills description, price and taxability but doesn't lock
 * them — shops discount and substitute constantly, and a line you can't adjust
 * just gets replaced by a free-form one anyway. `productId` is still recorded,
 * so the line stays traceable back to inventory.
 */
export function ChargeDialog({
  ticketId,
  products,
  charge,
  trigger,
  warranty = false,
  open: openProp,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  ticketId: string;
  products: ProductOption[];
  charge?: ChargeDraft;
  trigger: React.ReactNode;
  /**
   * Warranty job. The line is still recorded — the shop wants to know what a
   * claim cost it — but it starts at $0, because the customer already paid.
   */
  warranty?: boolean;
}) {
  const isEdit = charge !== undefined;
  const [ownOpen, setOwnOpen] = React.useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;

  const [productId, setProductId] = React.useState("none");
  const [description, setDescription] = React.useState(charge?.description ?? "");
  const [quantity, setQuantity] = React.useState(String(charge?.quantity ?? 1));
  const [unitPrice, setUnitPrice] = React.useState(
    charge ? dollars(charge.unitPriceCents) : warranty ? "0.00" : "",
  );
  const [taxable, setTaxable] = React.useState(charge?.taxable ?? true);
  const [priceError, setPriceError] = React.useState<string | null>(null);

  // Closing/resetting happens as part of the submit rather than in an effect
  // watching `state`, so it fires exactly once per successful save.
  const [state, formAction, pending] = useActionState(
    async (previous: ActionState, formData: FormData): Promise<ActionState> => {
      const result = isEdit
        ? await updateChargeAction(charge.id, previous, formData)
        : await addChargeAction(ticketId, previous, formData);
      if (result.ok) {
        setOpen(false);
        toast.success(isEdit ? "Charge updated." : "Charge added.");
        if (!isEdit) {
          setProductId("none");
          setDescription("");
          setQuantity("1");
          setUnitPrice(warranty ? "0.00" : "");
          setTaxable(true);
          setPriceError(null);
        }
      }
      return result;
    },
    EMPTY_STATE,
  );

  function pickProduct(value: string) {
    setProductId(value);
    const product = products.find((p) => p.id === value);
    if (!product) return;
    setDescription(product.name);
    setUnitPrice(warranty ? "0.00" : dollars(product.priceCents));
    setTaxable(product.taxable);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit charge" : "Add charge"}</DialogTitle>
          <DialogDescription>
            A part or labour. It goes on the customer’s bill.
          </DialogDescription>
        </DialogHeader>

        <form
          action={formAction}
          onSubmit={(event) => {
            // The server reads a blank or unreadable price as $0, which would quietly bill nothing.
            // A negative line is a discount here, so it is allowed; a blank or "abc" is not.
            const problem = priceProblem(unitPrice, { required: true, allowNegative: true });
            if (!problem) return;
            event.preventDefault();
            setPriceError(problem);
            document.getElementById("charge-price")?.focus();
          }}
          className="flex flex-col gap-3"
        >
          <input type="hidden" name="taxable" value={taxable ? "on" : ""} />
          {!isEdit ? (
            <input type="hidden" name="productId" value={productId} />
          ) : null}

          {state.error ? (
            <p role="alert" className="text-xs text-destructive">
              {state.error}
            </p>
          ) : null}

          {!isEdit ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="charge-product">From inventory</Label>
              <Select value={productId} onValueChange={pickProduct}>
                <SelectTrigger id="charge-product">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="none">Custom line…</SelectItem>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="charge-description">Description</Label>
            <Input
              id="charge-description"
              name="description"
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Display assembly replacement"
            />
          </div>

          {warranty && !isEdit ? (
            <p className="rounded-md bg-status-ready-bg px-3 py-2 text-xs font-medium text-status-ready-fg">
              Warranty job — parts and labour start at $0. Override the price if
              this part of the repair is not covered.
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="charge-quantity">Qty</Label>
              <Input
                id="charge-quantity"
                name="quantity"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="charge-price">Unit price</Label>
              <Input
                id="charge-price"
                name="unitPrice"
                inputMode="decimal"
                value={unitPrice}
                onChange={(event) => {
                  setUnitPrice(event.target.value);
                  setPriceError(null);
                }}
                placeholder="0.00"
                aria-invalid={priceError ? true : undefined}
                aria-describedby={priceError ? "charge-price-error" : undefined}
              />
              {priceError ? (
                <p id="charge-price-error" role="alert" className="text-xs text-destructive">
                  {priceError}
                </p>
              ) : null}
            </div>
          </div>

          <label className="flex w-fit cursor-pointer items-center gap-2">
            <Checkbox
              checked={taxable}
              onCheckedChange={(value) => setTaxable(value === true)}
            />
            <span className="text-sm text-foreground">Taxable</span>
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={pending}>
              {isEdit ? <ACTIONS.save /> : <ACTIONS.add />}
              {pending ? "Saving…" : isEdit ? "Save changes" : "Add charge"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The two buttons that open `ChargeDialog`, built here rather than by the card.
 *
 * `ChargesCard` is a Server Component, and a `<Button>` it created and handed
 * down as `trigger` reaches the dialog's `DialogTrigger asChild` as something
 * Radix cannot clone, so the server render of the whole card failed and the
 * page fell back to client rendering (with a console error). Building the
 * button on this side of the boundary means only plain data crosses it.
 */
export function AddChargeButton({
  ticketId,
  products,
  warranty = false,
}: {
  ticketId: string;
  products: ProductOption[];
  warranty?: boolean;
}) {
  // The screen's big "Add a charge" lands here with ?charge=1 and the form already open: one tap, not two.
  const params = useSearchParams();
  const asked = params?.get("charge") === "1";
  const [open, setOpen] = React.useState(asked);
  const [seen, setSeen] = React.useState(asked);
  if (seen !== asked) {
    setSeen(asked);
    if (asked) setOpen(true);
  }
  return (
    <ChargeDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next || !asked) return;
        // Leave the address as the plain Money tab, so the next press (or a reload) starts clean.
        const url = new URL(window.location.href);
        url.searchParams.delete("charge");
        window.history.replaceState(null, "", url);
      }}
      ticketId={ticketId}
      products={products}
      warranty={warranty}
      trigger={
        // The one card-header action size (32px), the same as Order part and Edit fields.
        <Button variant="outline" size="sm">
          <ACTIONS.add className="size-4" />
          Add charge
        </Button>
      }
    />
  );
}

export function EditChargeButton({
  ticketId,
  products,
  charge,
}: {
  ticketId: string;
  products: ProductOption[];
  charge: ChargeDraft;
}) {
  return (
    <ChargeDialog
      ticketId={ticketId}
      products={products}
      charge={charge}
      trigger={
        // 32px, the card-action size; a finger still gets 44px (the icon size's pointer-coarse floor).
        <Button variant="ghost" size="icon" className="size-8 [&_svg]:size-4" aria-label={`Edit ${charge.description}`}>
          <ACTIONS.edit className="size-4" />
        </Button>
      }
    />
  );
}
