"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { replyFromInboxAction } from "@/app/(app)/inbox/actions";
import { EMPTY_STATE, type ActionState } from "@/components/tickets/action-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ACTIONS } from "@/components/ui/icons";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Reach } from "@/lib/inbox/messages";

export type ReplyRepair = { id: string; number: number; subject: string; needsReply: boolean };
export type SavedReply = { id: string; title: string; body: string };

/**
 * The reply box under a conversation. It posts through the repair's own
 * "Message to customer" (see app/(app)/inbox/actions.ts); this only picks the
 * repair it belongs to, and says before sending whether it can reach them.
 */
export function ReplyForm({
  repairs,
  savedReplies,
  reach,
  canSetUp,
}: {
  /** Never empty. The first is the one waiting for an answer. */
  repairs: ReplyRepair[];
  savedReplies: SavedReply[];
  reach: Reach;
  /** The owner sets up email and texts; everyone else is told who to ask. */
  canSetUp: boolean;
}) {
  const [chosen, setChosen] = React.useState<string | null>(null);
  const [body, setBody] = React.useState("");
  const [picked, setPicked] = React.useState("");
  // Until someone chooses, the reply goes to whichever repair is waiting now.
  const repair = repairs.find((entry) => entry.id === chosen) ?? repairs[0];
  const reaches = reach.goesTo.length > 0;

  const [state, formAction, pending] = useActionState(
    async (previous: ActionState, formData: FormData): Promise<ActionState> => {
      const result = await replyFromInboxAction(repair.id, previous, formData);
      if (result.ok) {
        setBody("");
        setChosen(null);
        if (result.notice) toast.warning(result.notice, { duration: 10_000 });
        else toast.success(result.done ?? "Saved.");
      }
      return result;
    },
    EMPTY_STATE,
  );

  function applySaved(id: string) {
    setPicked("");
    const saved = savedReplies.find((entry) => entry.id === id);
    // Added to the words already typed, never over them.
    if (saved) setBody((current) => (current.trim() ? `${current.trimEnd()}\n\n${saved.body}` : saved.body));
  }

  return (
    <form id="inbox-reply" action={formAction} aria-label="Reply" className="flex scroll-mb-4 flex-col gap-3 border-t border-border p-4">
      {state.error ? <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive">{state.error}</p> : null}

      {repairs.length > 1 || savedReplies.length > 0 ? (
        <div className={cn("grid gap-3", repairs.length > 1 && savedReplies.length > 0 && "grid-cols-2")}>
          {repairs.length > 1 ? (
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="inbox-repair">About</Label>
              <Select value={repair.id} onValueChange={setChosen}>
                <SelectTrigger id="inbox-repair" className="[&>span]:truncate"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-64">
                  {repairs.map((entry) => (
                    <SelectItem key={entry.id} value={entry.id}>
                      #{entry.number} {entry.subject}{entry.needsReply ? " (needs reply)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {savedReplies.length > 0 ? (
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="inbox-saved">Saved reply</Label>
              <Select value={picked} onValueChange={applySaved}>
                <SelectTrigger id="inbox-saved" className="[&>span]:truncate"><SelectValue placeholder="Choose one" /></SelectTrigger>
                <SelectContent className="max-h-64">
                  {savedReplies.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>
      ) : null}

      <Textarea
        name="body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || pending) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
        aria-keyshortcuts="Control+Enter Meta+Enter"
        aria-label={`Reply about repair #${repair.number}`}
        aria-describedby="inbox-reach"
        placeholder="Write a reply"
        rows={3}
        maxLength={20_000}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p id="inbox-reach" className="min-w-0 text-[13px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
          {reaches ? (
            <>Goes by {reach.goesTo.join(" and by ")}. Also saved on repair #{repair.number}.</>
          ) : (
            <>
              <strong className="font-semibold text-foreground">{reach.why}</strong> A reply is saved on repair #{repair.number} but not sent.{" "}
              {reach.notSetUp ? (
                canSetUp ? (
                  <Link href="/settings?tab=messaging" data-touch-control className="inline-flex items-center font-semibold text-accent-soft-foreground underline underline-offset-2">Open Settings</Link>
                ) : (
                  "Ask the shop owner to set them up."
                )
              ) : null}
            </>
          )}
        </p>
        <Button type="submit" size="xl" variant={reaches ? "default" : "outline"} disabled={pending || !body.trim()} className="shrink-0">
          {reaches ? <ACTIONS.send aria-hidden /> : <ACTIONS.save aria-hidden />}
          {pending ? "Saving…" : reaches ? "Send reply" : "Save without sending"}
        </Button>
      </div>
    </form>
  );
}
