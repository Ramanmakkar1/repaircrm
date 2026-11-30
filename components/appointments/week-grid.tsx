import Link from "next/link";
import { format } from "date-fns";
import { ChevronDown, ChevronUp } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/components/ui/cn";
import {
  APPOINTMENT_STATUS_META,
  EASY_MIN_BLOCK_PX,
  HOUR_SLOTS,
  MIN_BLOCK_PX,
  VISIBLE_HOURS,
  asAppointmentStatus,
  customerNameOf,
  hourLabel,
  initialsOf,
  isOnDay,
  layoutDay,
  nowOffsetMinutes,
  shortTime,
  toDateParam,
  todayIn,
  type CalendarAppointment,
} from "./calendar-meta";

/** `n` hours of the grid, in CSS: the hour height is `--rf-hour` (see WeekGrid). */
function hoursCss(hours: number): string {
  return `calc(var(--rf-hour) * ${Number(hours.toFixed(4))})`;
}

/**
 * The calendar itself — rendered entirely on the SERVER.
 *
 * There is no calendar runtime here: a day column is a `position: relative` box
 * exactly `VISIBLE_HOURS` hours tall, and every appointment is one
 * absolutely-positioned block whose `top` and `height` come from arithmetic on
 * its own timestamps (see layoutDay). That buys three things a client-side grid
 * would not: the whole week is in the first HTML response, overlapping bookings
 * are laid into side-by-side lanes before anything paints, and the only
 * JavaScript on the page is the dialog.
 *
 * The hour height is CSS (`--rf-hour`), so the server render follows the
 * pointer: Full mode draws 64px hours; Easy mode 60px with a mouse (most of a
 * laptop's day on one screen) and 80px under a finger. No Easy block is under
 * 40px.
 *
 * Interaction is links, for the same reason: an empty hour links to
 * `?at=<slot>` and a block links to `?edit=<id>`, so both are deep-linkable,
 * survive a refresh, and work with the back button.
 *
 * Where a booking sits is read on the SHOP'S wall clock (`zone`). `easy` draws
 * the counter version: bigger words, and "Today" written over today's column.
 */
export function WeekGrid({
  days,
  appointments,
  slotHref,
  editHref,
  now,
  zone,
  easy = false,
}: {
  days: Date[];
  appointments: CalendarAppointment[];
  slotHref: (day: Date, hour: number) => string;
  editHref: (id: string) => string;
  now: Date;
  zone?: string;
  easy?: boolean;
}) {
  const columns = `${easy ? 64 : 60}px repeat(${days.length}, minmax(0, 1fr))`;
  const todayKey = toDateParam(todayIn(now, zone));

  return (
    <Card className="overflow-hidden">
      {/* Seven columns need room; below that the list underneath is the view. */}
      <div className="overflow-x-auto">
        <div
          className={easy ? "[--rf-hour:60px] pointer-coarse:[--rf-hour:80px]" : "[--rf-hour:64px]"}
          style={{ minWidth: days.length > 1 ? 720 : 360 }}
        >
          {/* ------------------------------------------------ day headings -- */}
          <div
            className="grid border-b border-border bg-surface"
            style={{ gridTemplateColumns: columns }}
          >
            <div />
            {days.map((day) => {
              const today = toDateParam(day) === todayKey;
              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "flex flex-col items-center gap-0.5 border-l border-border px-2",
                    easy ? "py-2" : "py-3",
                    today && "bg-accent-soft/40",
                  )}
                >
                  <span
                    className={cn(
                      "font-semibold",
                      // Easy names the day in plain words ("Today", "Tue"); Full keeps its small capitals.
                      easy ? "text-[13px]" : "text-[11.5px] uppercase tracking-wide",
                      today ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {today && easy ? "Today" : format(day, "EEE")}
                  </span>
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full text-body font-bold tabular-nums",
                      today
                        ? "bg-accent text-accent-foreground"
                        : "text-foreground",
                    )}
                  >
                    {format(day, "d")}
                  </span>
                </div>
              );
            })}
          </div>

          {/* -------------------------------------------------- hour grid -- */}
          <div className="grid" style={{ gridTemplateColumns: columns }}>
            {/* Time gutter. Labels sit ON the hour line, nudged up half a line. */}
            <div className="relative" style={{ height: hoursCss(VISIBLE_HOURS) }}>
              {HOUR_SLOTS.map((hour) => (
                <div
                  key={hour}
                  className="relative"
                  style={{ height: "var(--rf-hour)" }}
                >
                  <span
                    className={cn(
                      "absolute -top-2 right-2 font-medium tabular-nums",
                      easy ? "text-[12.5px] text-muted-foreground" : "text-[11.5px] text-faint-foreground",
                    )}
                  >
                    {hourLabel(hour)}
                  </span>
                </div>
              ))}
            </div>

            {days.map((day) => (
              <DayColumn
                key={day.toISOString()}
                day={day}
                appointments={appointments.filter((appointment) =>
                  isOnDay(appointment.startsAt, day, zone),
                )}
                slotHref={slotHref}
                editHref={editHref}
                now={now}
                zone={zone}
                today={toDateParam(day) === todayKey}
                easy={easy}
              />
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function DayColumn({
  day,
  appointments,
  slotHref,
  editHref,
  now,
  zone,
  today,
  easy,
}: {
  day: Date;
  appointments: CalendarAppointment[];
  slotHref: (day: Date, hour: number) => string;
  editHref: (id: string) => string;
  now: Date;
  zone?: string;
  today: boolean;
  easy: boolean;
}) {
  const minBlockPx = easy ? EASY_MIN_BLOCK_PX : MIN_BLOCK_PX;
  // Laid out in minutes; the pixels are CSS (`--rf-hour`), so only the lanes and minutes are used here.
  const placed = layoutDay(day, appointments, { zone });
  const nowMinutes = today ? nowOffsetMinutes(now, zone) : null;

  return (
    <div
      className={cn("relative border-l border-border", today && "bg-accent-soft/15")}
      style={{ height: hoursCss(VISIBLE_HOURS) }}
    >
      {/* Empty hours are the click target for "book something here". */}
      {HOUR_SLOTS.map((hour) => (
        <Link
          key={hour}
          href={slotHref(day, hour)}
          scroll={false}
          aria-label={`Book ${format(day, "EEEE d MMMM")} at ${hourLabel(hour)}`}
          className="block border-t border-border transition-colors hover:bg-accent-soft/50"
          style={{ height: "var(--rf-hour)" }}
        />
      ))}

      {nowMinutes !== null ? (
        <div
          className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-status-overdue"
          style={{ top: hoursCss(nowMinutes / 60) }}
        >
          <span className="absolute -left-1 -top-[5px] size-2 rounded-full bg-status-overdue" />
        </div>
      ) : null}

      {placed.map(({ item, startMinutes, minutes, outside, lane, lanes }) => {
        const status = asAppointmentStatus(item.status);
        const meta = APPOINTMENT_STATUS_META[status];
        const customerName = customerNameOf(item.customer);
        const initials = initialsOf(item.assignedTo?.name);
        const roomy = minutes >= (easy ? 60 : 50);
        // A visit outside 8 AM-8 PM is pinned to the edge of the grid; it is drawn 40px tall
        // so its real time fits under its name.
        const height = `max(${outside ? Math.max(minBlockPx, 40) : minBlockPx}px, ${hoursCss(minutes / 60)})`;
        // Never below the last hour line: a late block sits inside the last hour.
        const top = `max(0px, min(${hoursCss(startMinutes / 60)}, ${hoursCss(VISIBLE_HOURS)} - ${height}))`;
        const OutsideIcon = outside === "before" ? ChevronUp : ChevronDown;

        return (
          <Link
            key={item.id}
            href={editHref(item.id)}
            scroll={false}
            className={cn(
              "absolute z-10 flex flex-col gap-0.5 overflow-hidden rounded-md border px-2 shadow-xs transition-colors",
              outside && !roomy ? "py-0.5" : "py-1",
              easy ? "text-[13px]" : "text-[11.5px]",
              // After the size: tailwind-merge drops a line height that comes before a font size.
              "leading-tight",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
              meta.block,
            )}
            style={{
              top,
              height,
              left: `calc(${(lane / lanes) * 100}% + 2px)`,
              width: `calc(${100 / lanes}% - 4px)`,
            }}
            title={`${shortTime(item.startsAt, zone)} · ${item.title}${
              customerName ? ` · ${customerName}` : ""
            }`}
          >
            <span className="flex items-baseline justify-between gap-1">
              <span className="truncate font-bold">{easy ? (customerName ?? item.title) : item.title}</span>
              {initials ? (
                <span className="shrink-0 rounded-sm bg-surface/70 px-1 text-[10px] font-bold tabular-nums">
                  {initials}
                </span>
              ) : null}
            </span>
            {outside ? (
              // Before 8 AM or after 8 PM: the real time, with an arrow to say it is off the grid.
              <span className="flex min-w-0 items-center gap-0.5 font-semibold tabular-nums">
                <OutsideIcon aria-hidden className="size-3 shrink-0" strokeWidth={2.5} />
                <span className="truncate">{shortTime(item.startsAt, zone)}</span>
              </span>
            ) : roomy ? (
              <span className="truncate tabular-nums opacity-80">
                {shortTime(item.startsAt, zone)}
              </span>
            ) : null}
            {roomy ? (
              easy ? (
                // A visit still to come is the normal case; Done and Canceled say so in words.
                status !== "SCHEDULED" ? (
                  <span className="truncate font-semibold">{meta.label}</span>
                ) : customerName ? (
                  <span className="truncate opacity-80">{item.title}</span>
                ) : null
              ) : customerName ? (
                <span className="truncate opacity-80">{customerName}</span>
              ) : null
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
