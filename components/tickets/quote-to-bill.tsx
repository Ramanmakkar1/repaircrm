"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatCents } from "@/lib/money";
import { addChargeAction } from "@/app/(app)/tickets/actions";
import { EMPTY_STATE } from "./action-state";

/**
 * The price quoted at check-in, one tap from being the repair's first charge.
 *
 * Without it a repair quoted at $129 reaches the counter "Not billed" and the
 * customer waits while someone types the charge in. Shown only while the repair
 * has no charges, and only to the people who handle money (the action refuses
 * anyone else). It goes on as a plain taxable line the counter can still edit.
 */
export function QuoteToBill({
  ticketId,
  quotedCents,
  description,
}: {
  ticketId: string;
  quotedCents: number;
  /** What the line says, e.g. "Screen Repair — Apple iPhone 13". */
  description: string;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const add = () =>
    start(async () => {
      const form = new FormData();
      form.set("description", description);
      form.set("unitPrice", (quotedCents / 100).toFixed(2));
      form.set("quantity", "1");
      form.set("taxable", "on");
      const result = await addChargeAction(ticketId, EMPTY_STATE, form);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`${formatCents(quotedCents)} is on the bill.`);
      router.refresh();
    });

  return (
    <Button type="button" variant="outline" onClick={add} disabled={pending} className="h-10 w-full justify-start rounded-lg px-4 text-[14px]">
      <Plus aria-hidden />
      {pending ? "Adding…" : `Put the ${formatCents(quotedCents)} quote on the bill`}
    </Button>
  );
}
