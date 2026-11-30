"use client";
import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { saveStaffPinAction } from "@/app/(app)/staff-switch/actions";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
export function StaffPin() {
 const [state, action, pending] = useActionState(saveStaffPinAction, {});
 return (
  <Card>
   <CardHeader icon={KeyRound} title="Your counter PIN" description="Switch staff on a signed-in shared tablet. Six digits; a switch lasts eight hours. Accounts with two-step sign-in use full sign-in." />
   <CardContent>
    <form action={action} className="flex flex-col gap-4">
     {state.error ? <p role="alert" className="text-[14px] text-destructive">{state.error}</p> : null}
     {state.message ? <p role="status" className="text-[14px] text-muted-foreground">{state.message}</p> : null}
     {/* Three short fields side by side, like the Password card: a six-digit PIN needs no full-width box. */}
     <div className="grid gap-4 sm:grid-cols-3">
      <div className="flex flex-col gap-1.5"><Label htmlFor="pin-password">Current password</Label><Input id="pin-password" name="password" type="password" autoComplete="current-password" required /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="new-pin">New PIN</Label><Input id="new-pin" name="pin" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off" /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="confirm-pin">Confirm PIN</Label><Input id="confirm-pin" name="confirm" type="password" inputMode="numeric" maxLength={6} autoComplete="off" /></div>
     </div>
     <div className="flex flex-wrap gap-3"><SubmitButton className="pointer-coarse:h-12">Save PIN</SubmitButton><Button type="submit" variant="outline" name="remove" value="yes" disabled={pending} className="pointer-coarse:h-12">Remove PIN</Button></div>
    </form>
   </CardContent>
  </Card>
 );
}
