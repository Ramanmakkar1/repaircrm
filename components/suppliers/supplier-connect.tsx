"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { connectSupplierAction } from "@/app/(app)/settings/integrations/suppliers/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import type { SupplierPreset } from "@/lib/suppliers/registry";

import { FIELD_CLASS, Field, SELECT_CLASS } from "./supplier-ui";

const ConnectIcon = ACTIONS.connect;

/**
 * The three ways in: MobileSentrix, Injured Gadgets, any other supplier. Each
 * tile says plainly what that supplier offers today, so nobody connects
 * expecting a live feed that does not exist. Connecting asks only for what is
 * needed to send an order; the price list and API keys come on the next screen.
 */
export function SupplierConnect({
  presets,
  vendors,
  connectedNames,
}: {
  presets: readonly SupplierPreset[];
  /** Vendors not yet connected, for "any other supplier". */
  vendors: { id: string; name: string; email: string | null }[];
  /** Presets already connected (by vendor name, lower case). */
  connectedNames: string[];
}) {
  const [open, setOpen] = React.useState<SupplierPreset | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {presets.map((preset) => {
          const already = preset.vendorName !== null && connectedNames.includes(preset.vendorName.toLowerCase());
          return (
            <Card key={preset.id} className="flex flex-col">
              <CardHeader icon={ICONS.vendor} title={preset.label} description={preset.summary} />
              <CardContent className="flex flex-1 flex-col gap-2 px-4 py-3">
                <ul className="flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug text-muted-foreground">
                  {preset.offers.map((offer) => (
                    <li key={offer}>{offer}</li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="px-4 py-3">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  disabled={already}
                  onClick={() => setOpen(preset)}
                >
                  <ConnectIcon />
                  {already ? "Connected" : `Connect ${preset.vendorName ?? "a supplier"}`}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
      {open ? (
        <ConnectDialog key={open.id} preset={open} vendors={vendors} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );
}

function ConnectDialog({
  preset,
  vendors,
  onClose,
}: {
  preset: SupplierPreset;
  vendors: { id: string; name: string; email: string | null }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [vendorId, setVendorId] = React.useState("");
  const [vendorName, setVendorName] = React.useState("");
  const [orderEmail, setOrderEmail] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [region, setRegion] = React.useState<"us" | "ca">("us");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await connectSupplierAction({
      driver: preset.id,
      vendorId,
      vendorName,
      orderEmail,
      accountNumber,
      ...(preset.hasApi ? { region } : {}),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(`${preset.vendorName ?? (vendorName || "Supplier")} connected. Add their price list next.`);
    onClose();
    router.push(`/settings/integrations/suppliers/${result.id}`);
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">Connect {preset.vendorName ?? "a supplier"}</DialogTitle>
          <DialogDescription className="text-body">{preset.credentialsHelp}</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="flex flex-col gap-4">
          {error ? (
            <p role="alert" className="text-label font-medium text-destructive">
              {error}
            </p>
          ) : null}

          {preset.vendorName === null ? (
            <>
              {vendors.length > 0 ? (
                <Field label="Supplier" htmlFor="supplier-vendor">
                  <select
                    id="supplier-vendor"
                    className={SELECT_CLASS}
                    value={vendorId}
                    onChange={(event) => {
                      setVendorId(event.target.value);
                      const picked = vendors.find((vendor) => vendor.id === event.target.value);
                      if (picked?.email && !orderEmail) setOrderEmail(picked.email);
                    }}
                  >
                    <option value="">A new supplier</option>
                    {vendors.map((vendor) => (
                      <option key={vendor.id} value={vendor.id}>
                        {vendor.name}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              {vendorId === "" ? (
                <Field label="Supplier name" htmlFor="supplier-name">
                  <Input
                    id="supplier-name"
                    required
                    autoFocus
                    value={vendorName}
                    onChange={(event) => setVendorName(event.target.value)}
                    placeholder="Parts wholesaler"
                    className={FIELD_CLASS}
                  />
                </Field>
              ) : null}
            </>
          ) : null}

          <Field
            label="Email for orders"
            htmlFor="supplier-order-email"
            hint="Purchase orders are emailed here with a PDF and a CSV attached. Ask your rep which address their order desk reads."
          >
            <Input
              id="supplier-order-email"
              type="email"
              value={orderEmail}
              onChange={(event) => setOrderEmail(event.target.value)}
              placeholder="orders@supplier.com"
              className={FIELD_CLASS}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your account number" htmlFor="supplier-account">
              <Input
                id="supplier-account"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                className={`${FIELD_CLASS} font-mono`}
              />
            </Field>
            {preset.hasApi ? (
              <Field label="Store" htmlFor="supplier-region">
                <select
                  id="supplier-region"
                  className={SELECT_CLASS}
                  value={region}
                  onChange={(event) => setRegion(event.target.value === "ca" ? "ca" : "us")}
                >
                  <option value="us">United States (.com)</option>
                  <option value="ca">Canada (.ca)</option>
                </select>
              </Field>
            ) : null}
          </div>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Connecting…" : "Connect"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
