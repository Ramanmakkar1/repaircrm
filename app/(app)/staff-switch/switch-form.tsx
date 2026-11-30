"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { switchStaffAction } from "./actions";
import { cn } from "@/components/ui/cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { InitialsVisual } from "@/components/ui/record-card";
import { SubmitButton } from "@/components/ui/submit-button";

const LINK = "flex min-h-10 items-center font-medium text-accent-soft-foreground hover:underline";

/**
 * Who is at the counter: pick your name (a row with your initials; the chosen
 * one is outlined, so the blue Switch staff stays the one filled button), type
 * your PIN under its label, switch. The same header and card as every screen.
 */
export function StaffSwitch({ staff }: { staff: { id: string; name: string }[] }) {
  const [id, setId] = useState("");
  const [state, action] = useActionState(switchStaffAction, {});
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Who’s at the counter?" description="Choose your name, then enter your PIN." />
      <section className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="userId" value={id} />
          <div role="group" aria-label="Staff" className="grid grid-cols-2 gap-2">
            {staff.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={id === s.id}
                onClick={() => setId(s.id)}
                className={cn(
                  "flex min-h-12 min-w-0 items-center gap-3 rounded-xl border px-3 py-1.5 text-left text-[15px] font-semibold transition-colors pointer-coarse:min-h-14",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  id === s.id ? "border-accent bg-accent-soft ring-1 ring-accent" : "border-border bg-surface hover:border-ring",
                )}
              >
                <InitialsVisual name={s.name} className={cn("size-9 shrink-0 text-[13px]", id === s.id && "bg-surface")} />
                <span className="min-w-0 leading-tight [overflow-wrap:anywhere]">{s.name}</span>
              </button>
            ))}
          </div>
          {staff.length ? (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="switch-pin" className="text-[14px]">
                  Six-digit PIN
                </Label>
                <Input
                  key={id}
                  id="switch-pin"
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  autoComplete="off"
                  required
                  autoFocus={Boolean(id)}
                  className="h-10 text-[14px]"
                />
              </div>
              <SubmitButton disabled={!id} className="h-11 w-full pointer-coarse:h-12">
                Switch staff
              </SubmitButton>
            </>
          ) : (
            <p className="text-[14px] text-muted-foreground">No PINs set yet. Each person can set theirs in Your profile.</p>
          )}
          {state.error ? (
            <p role="alert" className="text-[14px] font-medium text-destructive">
              {state.error}
            </p>
          ) : null}
        </form>
      </section>
      <div className="flex max-w-md flex-wrap items-center gap-x-6 gap-y-1 text-[14px]">
        <Link href="/settings?tab=profile" className={LINK}>
          Set your PIN
        </Link>
        <Link href="/counter" className={LINK}>
          Back to work
        </Link>
        <form action="/logout" method="post">
          <button className={LINK}>Use full sign-in instead</button>
        </form>
      </div>
    </div>
  );
}
