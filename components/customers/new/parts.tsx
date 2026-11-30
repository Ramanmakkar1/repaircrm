"use client";

import * as React from "react";
import { Check, Building2, FileText, Mail, MapPin, MessageSquareText, Percent, type LucideIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Section } from "@/lib/customers/form-sections";

/**
 * The small pieces of the Easy-mode customer quick add: a big labelled field,
 * the tiles that switch the optional sections on, the "Text updates" row, and
 * the card an open section shows its fields in.
 */

/**
 * The two main boxes: 44px with 15px text on a mouse. A finger gets 48px and 16px
 * text from Easy mode's touch rules (globals.css, pointer: coarse).
 */
export const BIG_INPUT = "h-11 rounded-lg px-3.5 text-[15px]";
/** The optional sections' inputs: the standard 40px field. */
export const FIELD_INPUT = "h-10 rounded-lg text-[14px]";

export const SECTION_TILES: {
  section: Section;
  icon: LucideIcon;
  /** The tile's name and the heading of the card that opens. */
  title: string;
  heading: string;
}[] = [
  { section: "email", icon: Mail, title: "Add email", heading: "Email" },
  { section: "address", icon: MapPin, title: "Add address", heading: "Address" },
  { section: "business", icon: Building2, title: "Business", heading: "Business" },
  { section: "notes", icon: FileText, title: "Notes", heading: "Notes" },
  { section: "tax", icon: Percent, title: "Tax", heading: "Tax settings" },
];

/** A label above one input, an error under it in words. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  big = false,
  hideLabel = false,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  /** The two main boxes (kept for callers; a semibold label, the rest medium). */
  big?: boolean;
  /** For a card whose heading already names its one field ("Email"): the label stays for screen readers only. */
  hideLabel?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor} className={cn(big ? "text-[14px]" : "text-[14px] font-medium", hideLabel && "sr-only")}>{label}</Label>
      {children}
      {error ? (
        <p className="text-[13px] font-medium text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * One box that switches an optional section on or off. A real button with
 * aria-pressed; when on it is tinted AND says "Added" (a word and a tick, not
 * only a colour). A compact 40px button with its icon on the left: two to a row
 * on a phone, all five in one row from the tablet width up.
 */
export function SectionTile({
  icon: Icon,
  title,
  open,
  onToggle,
  className,
}: {
  icon: LucideIcon;
  title: string;
  open: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={onToggle}
      className={cn(
        "inline-flex h-10 min-w-0 items-center gap-2 rounded-lg border px-3 text-left text-[14px] font-medium shadow-xs transition-colors duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        open ? "border-accent bg-accent-soft text-accent-soft-foreground" : "border-border-strong bg-surface text-foreground hover:bg-surface-hover",
        className,
      )}
    >
      <Icon aria-hidden className={cn("size-4 shrink-0", !open && "text-muted-foreground")} strokeWidth={2} />
      <span className="truncate">{title}</span>
      {open ? (
        <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 pl-1 text-[12px] font-semibold leading-none">
          <Check aria-hidden className="size-3.5" strokeWidth={3} />
          {/* A phone keeps only the tick (the tint and the tick still say it), so "Add email" is not cut to "Add e…". */}
          <span className="max-sm:sr-only">Added</span>
        </span>
      ) : null}
    </button>
  );
}

/** The card an open section shows its fields in. */
export function SectionCard({
  icon: Icon,
  heading,
  children,
}: {
  icon: LucideIcon;
  heading: string;
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3.5 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <h3 id={id} className="flex items-center gap-2.5 text-[15px] font-semibold">
        <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-surface-hover">
          <Icon className="size-4" strokeWidth={2} />
        </span>
        {heading}
      </h3>
      {children}
    </section>
  );
}

/** The word under the number: "Text updates: On", with the switch to change it. */
export function TextUpdatesRow({
  on,
  hasNumber,
  onChange,
}: {
  on: boolean;
  hasNumber: boolean;
  onChange: (next: boolean) => void;
}) {
  const id = React.useId();
  const hint = on
    ? hasNumber
      ? "We text this number when the device is ready."
      : "Add a mobile number so we can text them."
    : hasNumber
      ? "No texts. Tap to turn on."
      : "Turns on when you add a mobile number.";
  return (
    <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg bg-surface-hover px-3.5 py-2.5">
      <MessageSquareText aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.9} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[14px] font-semibold">
          Text updates:{" "}
          <span
            className={cn(
              "ml-0.5 inline-block rounded px-1.5 py-px text-[12.5px]",
              on ? "bg-accent text-accent-foreground" : "border border-border-strong bg-surface text-foreground",
            )}
          >
            {on ? "On" : "Off"}
          </span>
        </span>
        <span className="text-[13px] text-muted-foreground">{hint}</span>
      </span>
      <Switch id={id} checked={on} onCheckedChange={onChange} />
    </label>
  );
}

/** A switch with its label, for the yes/no choices inside an open section. */
export function InlineSwitch({
  name,
  label,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4">
      <Label htmlFor={name} className="text-[14px] font-normal">{label}</Label>
      <Switch id={name} name={name} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
