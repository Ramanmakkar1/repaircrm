"use client";

import * as React from "react";
import { Loader2, Percent } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setMaxDiscountAction } from "@/app/(app)/settings/payments-actions";

/**
 * Settings → Payments → "Discounts at the till": the most staff can take off
 * a sale. Empty is no limit; 0 turns discounts off.
 */
export function MaxDiscountCard({ maxDiscountBps }: { maxDiscountBps: number | null }) {
  const [value, setValue] = React.useState(maxDiscountBps === null ? "" : String(maxDiscountBps / 100));
  const [pending, startTransition] = React.useTransition();
  const id = React.useId();

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await setMaxDiscountAction({ percent: value });
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });
  };

  return (
    <Card>
      <CardHeader
        icon={Percent}
        title="Discounts at the till"
        description="Owner and front desk can take money off a sale. Set the most a sale can be discounted, or leave it empty for no limit."
        action={pending ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
      />
      <CardContent>
        <form onSubmit={save} className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor={id}>Biggest discount (%)</Label>
            <Input
              id={id}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              inputMode="decimal"
              placeholder="No limit"
              className="h-11 w-36 text-right tabular-nums"
            />
          </div>
          <Button type="submit" variant="outline" disabled={pending} className="h-11">
            Save
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
