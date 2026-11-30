"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lock, X } from "lucide-react";
import { toast } from "sonner";

import { updateWorkflowAction } from "@/app/(app)/settings/actions";
import { updateSlaAction } from "@/app/(app)/settings/sla-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/components/ui/cn";
import { RESOLVED_STATUS } from "@/components/tickets/ticket-meta";
import { DEFAULT_DEVICE_KINDS, type DeviceKind } from "@/lib/intake-options";
import { MAX_SLA_HOURS, MIN_SLA_HOURS, type SlaHours } from "@/lib/sla";
import { ChecklistsCard, type ChecklistTemplateItem } from "./checklists-card";
import { IntakeOptionsEditor } from "./intake-options-editor";
import { SaveBar, type SaveBarState } from "./save-bar";
import { SlaCard, slaDraft, slaFromDraft, type SlaDraft } from "./sla-card";

/**
 * Devices & repair steps: what a shop defines for itself.
 *
 * Two save rules, each said on screen in words:
 *   - The device and problem boxes (IntakeOptionsEditor) save as they are
 *     changed and say "All changes saved".
 *   - The repair steps and the time each repair may take are fields, so they
 *     wait for the ONE Save pinned to the bottom of the screen.
 * Checklists are a list edited one at a time in their own sheet.
 *
 * All of it is stored in the `Shop.settings` JSON blob and read back by
 * components/tickets/ticket-meta.ts and lib/intake-options.ts. `Resolved` is
 * pinned: it is the last step the "still open" counts key off, so it can't be
 * removed.
 */
const AddIcon = ACTIONS.add;

export function WorkflowTab({
  problemTypes,
  ticketStatuses,
  sla,
  checklists,
  deviceKinds = DEFAULT_DEVICE_KINDS,
  problemPictures = {},
}: {
  problemTypes: string[];
  /** The shop's device boxes (the standard list until it changes them). */
  deviceKinds?: readonly DeviceKind[];
  /** A picture chosen for a problem, by name. */
  problemPictures?: Record<string, string>;
  ticketStatuses: string[];
  /** Response targets per priority — hours before a repair counts as late. */
  sla: SlaHours;
  checklists: ChecklistTemplateItem[];
}) {
  const router = useRouter();
  // The problem list is saved by the editor as it changes; it is kept here only so that
  // the Save below sends the list the editor last saved, never an older one.
  const [types, setTypes] = React.useState(problemTypes);
  const [savedStatuses, setSavedStatuses] = React.useState(ticketStatuses);
  const [statuses, setStatuses] = React.useState(ticketStatuses);
  const [savedSla, setSavedSla] = React.useState<SlaDraft>(() => slaDraft(sla));
  const [slaValues, setSlaValues] = React.useState<SlaDraft>(() => slaDraft(sla));
  const [busy, setBusy] = React.useState(false);
  const [justSaved, setJustSaved] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const statusesDirty = statuses.join("\n") !== savedStatuses.join("\n");
  const slaDirty = Object.keys(slaValues).some((key) => slaValues[key] !== savedSla[key]);
  const dirty = statusesDirty || slaDirty;
  const slaHours = slaFromDraft(slaValues);
  const invalid = slaDirty && slaHours === null;

  function touched() {
    setJustSaved(false);
    setProblem(null);
  }

  async function save() {
    if (!dirty) {
      setJustSaved(true);
      return;
    }
    if (invalid || !slaHours) return;
    setBusy(true);
    if (statusesDirty) {
      const result = await updateWorkflowAction({ problemTypes: types, ticketStatuses: statuses });
      if (!result.ok) {
        setBusy(false);
        setProblem(result.error);
        toast.error(result.error);
        return;
      }
      setSavedStatuses(statuses);
    }
    if (slaDirty) {
      const result = await updateSlaAction(slaHours);
      if (!result.ok) {
        setBusy(false);
        setProblem(result.error);
        toast.error(result.error);
        return;
      }
      setSavedSla(slaValues);
    }
    setBusy(false);
    setJustSaved(true);
    toast.success("Saved.");
    router.refresh();
  }

  const state: SaveBarState = busy ? "saving" : invalid ? "invalid" : dirty ? "dirty" : justSaved ? "saved" : "clean";

  return (
    <div className="flex flex-col gap-5">
      <IntakeOptionsEditor
        deviceKinds={deviceKinds}
        problemTypes={problemTypes}
        problemPictures={problemPictures}
        checklists={checklists}
        onProblemTypesChange={setTypes}
      />

      {/*
        The one Save belongs to the repair steps and the times only (the boxes above save as they
        change, the checklists below in their own sheet), so it is pinned while these two cards are
        on screen and rests under them, never over the other editors.
      */}
      <div className="flex flex-col gap-5">
        <ChipListCard
          icon={ICONS.checklist}
          title="Repair steps"
          description="The steps a repair goes through, in order. Staff move a repair along them, and customers see where theirs is."
          items={statuses}
          onChange={(next) => {
            setStatuses(next);
            touched();
          }}
          placeholder="Waiting for approval"
          addLabel="Add a step"
          pinned={RESOLVED_STATUS}
          pinnedHint={`"${RESOLVED_STATUS}" is always the last step and can't be removed: every "still open" count is worked out from it.`}
          removeHint="Taking a step away does not move any repair: repairs already at that step keep it until someone moves them on."
        />

        <SlaCard
          values={slaValues}
          onChange={(next) => {
            setSlaValues(next);
            touched();
          }}
        />

        <SaveBar
          state={state}
          onSave={save}
          onDiscard={() => {
            setStatuses(savedStatuses);
            setSlaValues(savedSla);
            setProblem(null);
          }}
          message={invalid ? `Hours must be a whole number from ${MIN_SLA_HOURS} to ${MAX_SLA_HOURS}.` : problem}
          label="Save steps and times"
        />
      </div>

      <ChecklistsCard templates={checklists} problemTypes={types} />
    </div>
  );
}

function ChipListCard({
  icon,
  title,
  description,
  items,
  onChange,
  placeholder,
  addLabel = "Add",
  pinned,
  pinnedHint,
  removeHint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  addLabel?: string;
  /** An entry that may not be removed (compared case-insensitively). */
  pinned?: string;
  pinnedHint?: string;
  /** What removing one does, said before anyone removes one. */
  removeHint?: string;
}) {
  const [draft, setDraft] = React.useState("");

  function add() {
    const value = draft.trim();
    if (!value) return;
    if (items.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setDraft("");
      return;
    }
    onChange([...items, value]);
    setDraft("");
  }

  return (
    <Card>
      <CardHeader icon={icon} title={title} description={description} />
      <CardContent className="flex flex-col gap-4">
        <ol className="flex flex-col gap-2">
          {items.map((item, index) => {
            const locked =
              pinned !== undefined &&
              item.toLowerCase() === pinned.toLowerCase();
            return (
              <li
                key={item}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-lg border px-3 py-1",
                  locked ? "border-accent-soft-foreground/30 bg-accent-soft" : "border-border bg-surface",
                )}
              >
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-hover text-[13px] font-semibold text-muted-foreground"
                >
                  {index + 1}
                </span>
                <span className={cn("min-w-0 flex-1 text-[14px] font-semibold [overflow-wrap:anywhere]", locked && "text-accent-soft-foreground")}>
                  {item}
                </span>
                {locked ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-medium text-accent-soft-foreground">
                    <Lock aria-hidden className="size-3.5" /> Always last
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`Remove ${item}`}
                    onClick={() => onChange(items.filter((i) => i !== item))}
                    className="h-10 shrink-0 px-3 text-[14px] pointer-coarse:h-12"
                  >
                    <X aria-hidden className="size-4" /> Remove
                  </Button>
                )}
              </li>
            );
          })}
          {items.length === 0 ? (
            <li className="text-body text-muted-foreground">
              Nothing here yet — add at least one.
            </li>
          ) : null}
        </ol>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
            placeholder={placeholder}
            maxLength={60}
            enterKeyHint="done"
            className="h-10 w-full sm:max-w-xs pointer-coarse:h-12"
            aria-label={`${addLabel}: name`}
          />
          <Button type="button" variant="outline" className="h-10 px-4 pointer-coarse:h-12" onClick={add} disabled={!draft.trim()}>
            <AddIcon aria-hidden /> {addLabel}
          </Button>
        </div>

        {pinnedHint || removeHint ? (
          <div className="flex flex-col gap-1 text-[14px] leading-relaxed text-muted-foreground">
            {removeHint ? <p>{removeHint}</p> : null}
            {pinnedHint ? <p>{pinnedHint}</p> : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
