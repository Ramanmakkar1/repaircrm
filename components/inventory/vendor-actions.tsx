"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { setVendorActiveAction } from "@/app/(app)/inventory/vendors/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ACTIONS } from "@/components/ui/icons";
import { FOOTER_ACTION } from "./record-with-actions";
import { VendorDialog, type VendorFormValues } from "./vendor-dialog";

/**
 * Edit and Deactivate / Reactivate for one supplier.
 *
 * Renders two sibling buttons. `strip` is the Easy-mode list look: full-height
 * ghost buttons for the footer of a RecordWithActions card. `easy` is the
 * Easy-mode supplier page: 48px outline / quiet buttons beside "New order".
 * Without either they are the small buttons the dense card grid has always used.
 *
 * Deactivating asks first: it hides the supplier from new orders, and a one-tap
 * mistake on a card is easy to make with a thumb.
 */
export function VendorActions({
  vendor,
  strip = false,
  easy = false,
  menu = false,
}: {
  vendor: VendorFormValues;
  strip?: boolean;
  easy?: boolean;
  /** One "..." button holding both, for a row on a phone. */
  menu?: boolean;
}) {
  const [pending, startTransition] = React.useTransition();
  const [confirming, setConfirming] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const words = strip || easy || menu;

  const toggleActive = () => {
    startTransition(async () => {
      const result = await setVendorActiveAction(vendor.id, !vendor.active);
      setConfirming(false);
      if (result.error) toast.error(result.error);
      else toast.success(vendor.active ? `${vendor.name} deactivated.` : `${vendor.name} reactivated.`);
    });
  };

  const big = easy ? "h-10 px-4 text-[14px] pointer-coarse:h-12 pointer-coarse:px-5" : undefined;

  return (
    <>
      {menu ? (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`More for ${vendor.name}`} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <ACTIONS.more />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                <ACTIONS.edit className="size-[18px] text-muted-foreground" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => (vendor.active ? setConfirming(true) : toggleActive())}>
                {vendor.active ? <ACTIONS.archive className="size-[18px] text-muted-foreground" /> : <ACTIONS.retry className="size-[18px] text-muted-foreground" />}
                {vendor.active ? "Deactivate" : "Reactivate"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {/* Mounted per opening, so a cancelled edit is forgotten. */}
          {editing ? <VendorDialog vendor={vendor} easy open onOpenChange={setEditing} /> : null}
        </>
      ) : (
        <>
      <VendorDialog
        vendor={vendor}
        easy={words}
        trigger={
          <Button
            variant={strip ? "ghost" : "outline"}
            size={strip || easy ? "default" : "sm"}
            className={strip ? cn(FOOTER_ACTION, "text-foreground") : easy ? big : "flex-1"}
          >
            <ACTIONS.edit className="size-4" />
            Edit
          </Button>
        }
      />
      <Button
        variant="ghost"
        size={strip || easy ? "default" : "sm"}
        disabled={pending}
        onClick={() => (vendor.active ? setConfirming(true) : toggleActive())}
        className={cn(
          strip ? FOOTER_ACTION : easy ? big : "flex-1",
          vendor.active
            ? strip || easy
              ? "text-muted-foreground hover:text-destructive"
              : "text-faint-foreground hover:text-destructive"
            : "text-accent-soft-foreground",
        )}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : vendor.active ? (
          <ACTIONS.archive className="size-4" />
        ) : (
          <ACTIONS.retry className="size-4" />
        )}
        {vendor.active ? "Deactivate" : "Reactivate"}
      </Button>
        </>
      )}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-lg">Deactivate {vendor.name}?</DialogTitle>
            <DialogDescription className="text-body">
              They will not be offered for new orders. Their past orders stay on file, and you can reactivate them at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" className="h-10 px-4 text-[14px] pointer-coarse:h-12" disabled={pending} onClick={() => setConfirming(false)}>
              Keep them
            </Button>
            <Button type="button" variant="destructive" className="h-10 px-4 text-[14px] pointer-coarse:h-12" disabled={pending} onClick={toggleActive}>
              {pending ? <Loader2 className="animate-spin" /> : <ACTIONS.archive />}
              Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
