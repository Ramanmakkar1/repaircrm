"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, UserRound, Wrench } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import Image from "next/image";
import { nameInitials } from "@/lib/initials";
import { postUpdateAction } from "@/app/(app)/tickets/actions";
import { EMPTY_STATE } from "./action-state";
import { boardNextStep, boardStatusNote, groupBoard, type BoardColumnId, type BoardStep } from "./repair-board-logic";
import { withOpen } from "./tickets-href";

/**
 * The Repairs board: every open repair in one of four fixed columns, so the
 * question a counter asks all day ("what is on the bench, what is stuck, what
 * can go home?") is answered by where a card sits.
 *
 *   Checked in   In progress   Waiting   Ready for pickup
 *
 * A card opens the side panel (?open=<id>, the URL is the state, so Back closes
 * it and a panel can be linked to). New and waiting cards also carry their one
 * next step, Start or Resume, pressed in place: the card moves column the
 * moment it is pressed and the server catches up behind it. Everything else
 * (Mark ready with its message, the money steps) happens in the panel, which is
 * the repair screen's own next-step button.
 *
 * Every word on a card is worked out by the page (one request-time clock, the
 * shop's time zone), so nothing here reads a clock and a card never changes
 * between the server's render and the browser's.
 */

export type BoardCard = {
  id: string;
  number: number;
  /** The problem, as written at check-in. */
  subject: string;
  status: string;
  /** "Apple iPhone 14", or null when no device is recorded. */
  device: string | null;
  /** The device family's photo (/images/...), or null for the plain spanner. */
  photo: string | null;
  customer: string;
  tech: string | null;
  /** "Overdue 2d" (alert), "Due in 23h", "Due Oct 12"; null when no date is promised. */
  due: { label: string; alert: boolean } | null;
  /** "Checked in 3d ago": said instead when there is no due date. */
  age: string;
};

type Move = { id: string; status: string };

export function RepairBoard({
  cards,
  statuses,
  baseHref,
  openId = null,
  easy = false,
  capped = false,
}: {
  /** Open repairs, already in the order each column shows them. */
  cards: BoardCard[];
  /** The shop's pipeline: Start and Resume move to its In Progress. */
  statuses: string[];
  /** This board's URL without ?open (filters and all): each card's link adds its id to it. */
  baseHref: string;
  /** The repair whose panel is open, drawn as selected. */
  openId?: string | null;
  /** Easy mode: the card's Start / Resume is the 40px control (48px on a touch screen). */
  easy?: boolean;
  /** More open repairs than the board loads: say so under the columns. */
  capped?: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = React.useTransition();
  const [moving, setMoving] = React.useState<string | null>(null);
  // The card moves column with the press; React drops the guess when the
  // transition settles, by which time the server's new status has arrived
  // (the action revalidates /tickets). A refused move simply falls back.
  const [shown, move] = React.useOptimistic(cards, (state: BoardCard[], next: Move) =>
    state.map((card) => (card.id === next.id ? { ...card, status: next.status } : card)),
  );
  const columns = groupBoard(shown);

  function press(card: BoardCard, step: BoardStep) {
    setMoving(card.id);
    startTransition(async () => {
      move({ id: card.id, status: step.target });
      // A status-only post, the same one the repair screen's Start and Resume
      // buttons make (no note, nothing sent to the customer).
      const body = new FormData();
      body.set("status", step.target);
      const result = await postUpdateAction(card.id, EMPTY_STATE, body);
      setMoving(null);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.done ? `#${card.number}: ${result.done}` : `#${card.number} moved to ${step.target}.`);
      router.refresh();
    });
  }

  return (
    <div className="@container flex flex-col gap-3">
      <div
        className={cn(
          // Narrow screens: the columns side by side, scrolled sideways one
          // column at a time, each only as tall as its own cards (an empty one
          // is a short, narrow lane, so the first busy one shows on a phone).
          // Wide enough for four: a plain four-column grid of equal lanes.
          "flex items-start snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]",
          "@min-[52rem]:grid @min-[52rem]:items-stretch @min-[52rem]:snap-none @min-[52rem]:grid-cols-4 @min-[52rem]:overflow-visible @min-[52rem]:pb-0",
        )}
        role="region"
        aria-label="Repairs board"
      >
        {columns.map((column) => {
          const headingId = `board-${column.id}`;
          return (
            <section
              key={column.id}
              aria-labelledby={headingId}
              data-board-column={column.id}
              className={cn(
                "flex shrink-0 snap-start flex-col gap-2 rounded-xl bg-surface-hover p-2 @min-[52rem]:w-auto @min-[52rem]:min-w-0",
                column.cards.length === 0 ? "w-40" : "w-[min(19rem,84vw)]",
              )}
            >
              {/* The count, once, beside the column's name: a grey number, not a badge. */}
              <h2 id={headingId} className="flex items-center justify-between gap-2 px-2 pb-0.5 pt-1.5 text-label font-semibold text-foreground">
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", COLUMN_DOT[column.id])} />
                  <span className="truncate">{column.label}</span>
                </span>
                <span className="rf-num font-medium text-muted-foreground">{column.cards.length}</span>
              </h2>
              {column.cards.length === 0 ? (
                <p className="px-2 pb-4 pt-2 text-label text-muted-foreground">Nothing here</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {column.cards.map((card) => (
                    <BoardCardItem
                      key={card.id}
                      card={card}
                      href={withOpen(baseHref, card.id)}
                      selected={card.id === openId}
                      step={boardNextStep(card.status, statuses)}
                      busy={moving === card.id}
                      easy={easy}
                      onStep={press}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {capped ? (
        <p className="text-label text-muted-foreground">
          Showing the newest open repairs only. Search or filter to find an older one.
        </p>
      ) : null}
    </div>
  );
}

/** The same hue each status wears everywhere else. The column's name says it too. */
const COLUMN_DOT: Record<BoardColumnId, string> = {
  "checked-in": "bg-status-new",
  "in-progress": "bg-status-in-progress",
  waiting: "bg-status-waiting",
  ready: "bg-status-ready",
};

function BoardCardItem({
  card,
  href,
  selected,
  step,
  busy,
  easy,
  onStep,
}: {
  card: BoardCard;
  href: string;
  selected: boolean;
  step: BoardStep | null;
  busy: boolean;
  easy: boolean;
  onStep: (card: BoardCard, step: BoardStep) => void;
}) {
  const title = card.device ?? card.subject;
  const problem = card.device ? card.subject.trim() : "";
  const note = boardStatusNote(card.status);

  return (
    // One box: the card and its button share a border, so the button can never
    // read as belonging to the card below it (the appointment cards' pattern).
    <li
      data-board-card={card.id}
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border bg-surface shadow-xs",
        selected ? "border-ring ring-2 ring-ring/25" : "border-border",
      )}
    >
      <Link
        href={href}
        // The panel opens over the board: keep the board where it is.
        scroll={false}
        aria-current={selected ? "true" : undefined}
        data-touch-control
        className="flex min-w-0 flex-col gap-1.5 p-3 transition-colors hover:bg-surface-hover/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* The device beside its name; everything under it gets the card's full width, so a narrow column still reads. */}
        <span className="flex min-w-0 items-start gap-2.5">
          {card.photo ? (
            <span aria-hidden className="rf-photo-frame relative block size-10 shrink-0 overflow-hidden rounded-lg border border-border">
              <Image src={card.photo} alt="" fill sizes="40px" className="object-contain p-1" />
            </span>
          ) : (
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
              <Wrench className="size-5" strokeWidth={1.8} />
            </span>
          )}
          <span className="line-clamp-2 min-w-0 flex-1 break-words pt-1 text-body font-semibold leading-snug text-foreground">{title}</span>
        </span>
        {problem ? <span className="line-clamp-2 text-label text-muted-foreground">{problem}</span> : null}
        {note ? <span className="text-caption font-medium text-foreground">{note}</span> : null}
        <span className="truncate text-caption text-muted-foreground">
          <span className="rf-num">#{card.number}</span> · {card.customer}
        </span>
        <span className="flex items-center justify-between gap-2 pt-0.5">
          {/* Red only once it is late; every other date stays grey. */}
          <span className={cn("rf-num min-w-0 truncate text-caption font-medium", card.due?.alert ? "text-destructive" : "text-muted-foreground")}>
            {card.due ? card.due.label : card.age}
          </span>
          <TechMark tech={card.tech} />
        </span>
      </Link>
      {step ? (
        <div className="px-2 pb-2">
          <Button
            type="button"
            variant="soft"
            size={easy ? "xl" : "sm"}
            className="w-full"
            disabled={busy}
            onClick={() => onStep(card, step)}
            aria-label={`${step.label} repair #${card.number}`}
          >
            <Play aria-hidden />
            {step.label}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/** The assigned person as small initials in a soft circle; a faint outline person when nobody has it yet. */
function TechMark({ tech }: { tech: string | null }) {
  return tech ? (
    <span title={tech} className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-soft-foreground">
      <span aria-hidden>{nameInitials(tech)}</span>
      <span className="sr-only">Assigned to {tech}</span>
    </span>
  ) : (
    <span title="Not assigned yet" className="flex size-6 shrink-0 items-center justify-center rounded-full border border-dashed border-border-strong text-faint-foreground">
      <UserRound aria-hidden className="size-3.5" strokeWidth={2} />
      <span className="sr-only">Unassigned</span>
    </span>
  );
}
