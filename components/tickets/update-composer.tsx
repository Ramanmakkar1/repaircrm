"use client";

import * as React from "react";
import { useActionState } from "react";
import { Lock, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/components/ui/cn";
import { DraftReplyControls } from "@/components/ai/draft-reply";
import { postUpdateAction } from "@/app/(app)/tickets/actions";
import { EMPTY_STATE, type ActionState } from "./action-state";
import { CannedManager, type Canned } from "./canned-manager";
import { useSetOptimisticStatus } from "./ticket-status";
import { needsCustomerMessage } from "./job-screen-logic";

/**
 * One card, one submit: change the status AND leave the note explaining why.
 *
 * Splitting those into two controls is how tickets end up with a status history
 * nobody can account for — so here a status move always carries its note, and a
 * note always records the status it was written against.
 */
export function UpdateComposer({
  ticketId,
  currentStatus,
  statuses,
  cannedResponses,
  canManageReplies = false,
  customerEmail,
  easy = false,
  fixedStatus,
  initialPublic = false,
  autoFocus = false,
  onPosted,
}: {
  ticketId: string;
  currentStatus: string;
  statuses: string[];
  cannedResponses: Canned[];
  /**
   * Owner and front desk: "Manage" beside the picker adds and deletes saved
   * replies (lib/saved-replies-access.ts). Everyone else only picks one.
   */
  canManageReplies?: boolean;
  customerEmail: string | null;
  /**
   * Easy mode: no card, no status picker (the status row on the repair screen
   * moves the status), a big two-way choice between a private note and a message
   * to the customer, and one big button.
   */
  easy?: boolean;
  /** The status this update moves the repair to; the picker is replaced by it. Used by the status sheet. */
  fixedStatus?: string;
  /** Start as a message to the customer instead of a private note. */
  initialPublic?: boolean;
  /** Put the cursor in the note on arrival (the Add note / Message customer tiles). */
  autoFocus?: boolean;
  /** Called once an update has been posted, so a sheet can close itself. */
  onPosted?: () => void;
}) {
  const [status, setStatus] = React.useState(fixedStatus ?? currentStatus);
  const [chosePublic, setIsPublic] = React.useState(initialPublic);
  // Moving to Waiting on Customer is a question to the customer, so it is
  // always a message to them (the server refuses it otherwise).
  const mustMessage = needsCustomerMessage(status, currentStatus);
  const isPublic = chosePublic || mustMessage;
  const [body, setBody] = React.useState("");
  const [subject, setSubject] = React.useState("");
  // "" shows the placeholder: the picker lists only the replies themselves, with
  // no "Insert…" row repeating the placeholder (QA hand-off 6).
  const [cannedValue, setCannedValue] = React.useState("");
  // Two composers can be on one page (the Updates tab and the status sheet), so the id is per instance.
  const cannedId = React.useId();

  /*
   * The header badge and the pipeline tracker move the instant this is
   * submitted, rather than a round trip later. The guess is set INSIDE the
   * action — `useActionState` runs it as a transition, and that is what scopes
   * the optimistic value to it: React holds the guess until the action settles
   * (by which point `revalidatePath` has already sent the real status down)
   * and drops it either way, so a refused post rolls the badge back on its own
   * with nothing here to remember to undo.
   */
  const setOptimisticStatus = useSetOptimisticStatus();

  // Clearing the composer belongs to the submit, not to an effect watching state:
  // an effect would also re-fire whenever this component re-rendered for an
  // unrelated reason, and could wipe a note the user had started retyping.
  const [state, formAction, pending] = useActionState(
    async (previous: ActionState, formData: FormData): Promise<ActionState> => {
      // From the FormData, not from the closure: this is the value actually
      // being posted, hidden input and all.
      const submitted = formData.get("status");
      if (typeof submitted === "string" && submitted) setOptimisticStatus(submitted);

      const result = await postUpdateAction(ticketId, previous, formData);
      if (result.ok) {
        setBody("");
        setSubject("");
        setCannedValue("");
        if (result.notice) toast.warning(result.notice, { duration: 12_000 });
        else toast.success(result.done ?? (formData.get("isPublic") === "on" ? "Update posted." : "Note added."));
        onPosted?.();
      }
      return result;
    },
    EMPTY_STATE,
  );

  // Re-sync when a status change lands (or another tab moved the ticket on).
  // React's documented "adjust state during render" pattern — cheaper and more
  // predictable than an effect, which would render once with the stale status.
  const [serverStatus, setServerStatus] = React.useState(currentStatus);
  if (serverStatus !== currentStatus) {
    setServerStatus(currentStatus);
    setStatus(fixedStatus ?? currentStatus);
  }

  function applyCanned(id: string) {
    // Back to the placeholder, so the same reply can be put in again.
    setCannedValue("");
    const canned = cannedResponses.find((c) => c.id === id);
    if (!canned) return;
    // Append rather than overwrite — losing half-typed text to a mis-click is
    // the fastest way to make people stop using canned replies.
    setBody((current) =>
      current.trim() ? `${current.trimEnd()}\n\n${canned.body}` : canned.body,
    );
    if (!subject.trim()) setSubject(canned.title);
  }

  const statusChanged = status !== currentStatus;
  // Easy mode and the status sheet move the status somewhere else (the status
  // row), so the picker is not offered a second time next to the note.
  const showStatusPicker = !easy && fixedStatus === undefined;

  const form = (
    <form action={formAction} className="flex flex-col gap-3">
      {/* Switch/Select values live in React state, so they ride along as
          hidden inputs rather than relying on control-specific form wiring. */}
      <input type="hidden" name="isPublic" value={isPublic ? "on" : ""} />
      <input type="hidden" name="status" value={status} />

      {state.error ? (
        <p
          role="alert"
          className="rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        {showStatusPicker ? (
          <div className="flex min-w-[12rem] flex-1 flex-col gap-1.5">
            <Label htmlFor="composer-status">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="composer-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
                {/* A legacy status not in the shop's current list must stay
                    selectable, or saving would silently rewrite it. */}
                {statuses.includes(currentStatus) ? null : (
                  <SelectItem value={currentStatus}>{currentStatus}</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div className="flex min-w-[12rem] flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor={cannedId}>Saved reply</Label>
            {canManageReplies ? <CannedManager responses={cannedResponses} /> : null}
          </div>
          <Select value={cannedValue} onValueChange={applyCanned} disabled={cannedResponses.length === 0}>
            <SelectTrigger id={cannedId}>
              <SelectValue placeholder={cannedResponses.length === 0 ? "No saved replies yet" : "Choose a saved reply"} />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {cannedResponses.map((canned) => (
                <SelectItem key={canned.id} value={canned.id}>
                  {canned.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isPublic ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="composer-subject">Subject</Label>
          <Input
            id="composer-subject"
            name="subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            maxLength={150}
            placeholder="Update on your repair"
          />
        </div>
      ) : null}

      {/* Sits above the textarea, not beside the submit: a draft is raw
          material for the note, and it has to be obvious it lands in the
          box rather than going anywhere near the customer on its own. */}
      <DraftReplyControls
        ticketId={ticketId}
        hasExistingText={body.trim().length > 0}
        onDraft={setBody}
      />

      <Textarea
        name="body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        // Enter is a new line; Ctrl+Enter (⌘+Enter on a Mac) posts, as in every chat and mail box.
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || pending) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
        aria-keyshortcuts="Control+Enter Meta+Enter"
        rows={4}
        autoFocus={autoFocus}
        aria-label={isPublic ? "Message to customer" : "Internal note"}
        placeholder={
          mustMessage
            ? "What do you need from them? An answer on the quote, a passcode…"
            : isPublic
              ? "What should the customer know?"
              : "What did you find, what did you do?"
        }
      />

      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2",
          easy && "flex-col items-stretch sm:flex-row sm:items-center",
        )}
      >
        <p className={cn("text-xs text-muted-foreground", easy && "text-label")}>
          {isPublic ? (
            customerEmail ? (
              <>
                <Send className="mr-1 inline size-3" />
                Logged to the customer outbox for {customerEmail}
              </>
            ) : (
              <span className="text-status-in-progress-fg">
                This customer has no email on file — it will be recorded but
                not deliverable.
              </span>
            )
          ) : (
            <>
              <Lock className="mr-1 inline size-3" />
              Internal only — the customer never sees this.
            </>
          )}
        </p>
        <Button
          type="submit"
          size={easy ? "lg" : "sm"}
          className={easy ? "px-5" : undefined}
          disabled={pending}
        >
          {isPublic ? <ACTIONS.send /> : <ACTIONS.save />}
          {pending
            ? "Posting…"
            : statusChanged
              ? `Update to ${status}`
              : isPublic
                ? "Send update"
                : "Add note"}
        </Button>
      </div>
    </form>
  );

  if (easy) {
    // The choice of who it is for sits above; the form itself is a white card,
    // like every other section on the repair screen's tabs.
    return (
      <section aria-label="Add an update" className="flex flex-col gap-3">
        {/* A two-way segmented switch, as wide as its words from `sm`. */}
        <div
          role="group"
          aria-label="Who is this for"
          className="grid grid-cols-2 gap-0.5 rounded-lg border border-border bg-surface p-0.5 sm:w-fit"
        >
          <ComposeChoice active={!isPublic} icon={Lock} onClick={() => setIsPublic(false)} disabled={mustMessage}>
            Private note
          </ComposeChoice>
          <ComposeChoice active={isPublic} icon={Send} onClick={() => setIsPublic(true)}>
            Message to customer
          </ComposeChoice>
        </div>
        {mustMessage ? (
          <p className="rounded-lg bg-accent-soft px-4 py-2.5 text-[14px] text-foreground">
            Their page will say the shop needs their answer, so tell them what the question is.
          </p>
        ) : null}
        <div className="rounded-xl border border-border bg-surface p-4">{form}</div>
      </section>
    );
  }

  return (
    <Card>
      <CardHeader
        icon={ICONS.message}
        title="Post an update"
        action={
          <div className="flex items-center gap-2">
            <Label
              htmlFor="isPublic"
              className={cn(
                "text-xs font-medium",
                isPublic ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {isPublic ? "Public update" : "Private note"}
            </Label>
            <Switch
              id="isPublic"
              checked={isPublic}
              disabled={mustMessage}
              onCheckedChange={setIsPublic}
              aria-label="Send this update to the customer"
            />
          </div>
        }
      />

      <CardContent>{form}</CardContent>
    </Card>
  );
}

/** One half of the private-note / message-to-customer choice: filled when chosen, and says so with aria-pressed. */
function ComposeChoice({
  active,
  icon: Icon,
  onClick,
  disabled = false,
  children,
}: {
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-4 text-[14px] font-semibold transition-colors disabled:opacity-50",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        // Chosen = soft blue, the same as the tabs: solid blue is kept for the one button that posts.
        active
          ? "bg-accent-soft text-accent-soft-foreground"
          : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {children}
    </button>
  );
}
