"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { ChevronRight, KeyRound, LogOut } from "lucide-react";
import { switchStaffAction } from "./actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { InitialsVisual } from "@/components/ui/record-card";
import { SubmitButton } from "@/components/ui/submit-button";

/**
 * Who is at the counter: a list of names, tap yours, type your PIN. One thing
 * on screen at a time, so nothing is waiting below a keyboard. With no PINs in
 * the shop yet it says what a PIN is for and where to make one.
 */
export function StaffSwitch({ staff }: { staff: { id: string; name: string }[] }) {
  const [id, setId] = useState("");
  const [state, action] = useActionState(switchStaffAction, {});
  const person = staff.find((s) => s.id === id);
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 sm:mx-0">
      <PageHeader title="Who’s at the counter?" description={staff.length && !person ? "Tap your name, then type your PIN." : undefined} />
      {staff.length === 0 ? (
        <section className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={KeyRound}
            title="Nobody has a PIN yet"
            hint="With a six-digit PIN, each person switches to their own name here without typing a password. Set yours, then ask the others to do the same."
            actionLabel="Set your PIN"
            actionHref="/settings?tab=profile"
          />
        </section>
      ) : !person ? (
        <ul aria-label="Staff" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {staff.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setId(s.id)}
                className="flex min-h-16 w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-surface-hover/60 active:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <InitialsVisual name={s.name} className="shrink-0" />
                <span className="min-w-0 flex-1 text-[15px] font-semibold leading-tight [overflow-wrap:anywhere]">{s.name}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-faint-foreground" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <form action={action} className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-5">
          <input type="hidden" name="userId" value={id} />
          <div className="flex items-center gap-3">
            <InitialsVisual name={person.name} className="shrink-0" />
            <span className="min-w-0 flex-1 text-[15px] font-semibold leading-tight [overflow-wrap:anywhere]">{person.name}</span>
            <Button type="button" variant="ghost" className="px-3" onClick={() => setId("")}>
              Not you?
            </Button>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="switch-pin" className="text-[14px]">
              Six-digit PIN
            </Label>
            {/* They tapped their name to type it, so the keyboard may open. */}
            <Input
              id="switch-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              autoComplete="off"
              enterKeyHint="done"
              required
              autoFocus
              className="rf-num h-12 text-center text-[20px] tracking-[0.4em]"
            />
          </div>
          {state.error ? (
            <p role="alert" className="text-[14px] font-medium text-destructive">
              {state.error}
            </p>
          ) : null}
          <SubmitButton className="h-11 w-full pointer-coarse:h-12">Switch staff</SubmitButton>
        </form>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {staff.length ? (
          <Button variant="ghost" className="px-3" asChild>
            <Link href="/settings?tab=profile">
              <KeyRound /> Set your PIN
            </Link>
          </Button>
        ) : null}
        <form action="/logout" method="post">
          <Button type="submit" variant="ghost" className="px-3">
            <LogOut /> Sign in with a password
          </Button>
        </form>
      </div>
    </div>
  );
}
