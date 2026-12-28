import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Clock, MessageSquare, Phone, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { MetaChip } from "@/components/ui/record-card";
import { DeviceVisual } from "@/components/dashboard/device-visual";
import { asPriority } from "./ticket-meta";
import { phoneLinks, priorityWords } from "./job-screen-logic";
import type { DueWords } from "./repair-card-facts";

/**
 * The top of the Easy-mode repair screen: a picture of the device, what it
 * is, where it stands, and who it is for, with the phone one tap away.
 *
 *   ← Repairs
 *   [ pic ]  #1008 Lenovo ThinkPad T14 Gen 3                    [ More ]
 *            ThinkPad T14 - pop-ups and browser redirects
 *            ● New   Due in 6h   Low priority
 *            Owen Fitzgerald   [ Call (512) 555-0189 ]  [ Text ]
 *
 * Everything is a word (status, due date, priority), the customer is a link and
 * the two phone buttons are siblings of it, never nested inside it. The picture
 * is the real intake photo when the shop took one, else the family picture for
 * the device (laptop, phone, console), else an icon.
 */
export function JobHeader({
  back,
  number,
  title,
  subject,
  deviceType,
  photoId,
  status,
  statusOnPhone = false,
  due,
  priority,
  customer,
  extras,
  more,
}: {
  /** Left out in Easy mode, where the shell's own Back is the one way back (never two). */
  back?: { label: string; href: string } | null;
  number: number;
  /** The device ("Lenovo ThinkPad T14 Gen 3"), or the subject when no device is on file. */
  title: string;
  /** What is wrong, when the title is the device. */
  subject?: string | null;
  /** The device type ("Laptop"), for the family picture. */
  deviceType?: string;
  /** The intake photo, when there is one. */
  photoId?: string;
  /** The live status badge. */
  status: React.ReactNode;
  /** The status slot shows something on a phone too (the progress line below already says the status there). */
  statusOnPhone?: boolean;
  due: DueWords | null;
  priority: string;
  customer: { id: string; name: string; phone?: string | null };
  /** Extra chips after the priority: the warranty claim, for one. */
  extras?: React.ReactNode;
  /** The `MoreActions` button. */
  more?: React.ReactNode;
}) {
  const phone = phoneLinks(customer.phone);

  return (
    <header className="flex flex-col gap-3">
      {back ? (
        <Link
          href={back.href}
          data-touch-control
          className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-lg text-[14px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft aria-hidden className="size-4 shrink-0" />
          {back.label}
        </Link>
      ) : null}

      {/* More sits in the top-right corner; on a phone it is the last tile of the action row (JobQuickActions). */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-3 sm:gap-x-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-y-2">
        <DeviceVisual
          label={title}
          type={deviceType ?? ""}
          photoId={photoId}
          className="size-16 self-start rounded-xl sm:row-span-3 sm:size-18"
        />
        <div className="flex min-w-0 flex-col gap-0.5 sm:col-start-2 sm:row-start-1">
          <h1 className="break-words text-xl font-semibold leading-tight tracking-tight sm:text-2xl">
            <span className="rf-num">#{number}</span> {title}
          </h1>
          {subject ? <p className="text-[14px] leading-snug text-muted-foreground">{subject}</p> : null}
        </div>

        {/* The state of it, all in words. Under the picture on a phone so the three fit one line. */}
        <div className={cn("col-span-3 flex flex-wrap items-center gap-x-3 gap-y-2 sm:col-span-1 sm:col-start-2 sm:row-start-2", !statusOnPhone && !due && !extras && asPriority(priority) === "NORMAL" && "max-sm:hidden")}>
          {status}
          {due ? (
            <MetaChip icon={Clock} tone={due.alert ? "alert" : "neutral"}>
              {due.label}
            </MetaChip>
          ) : null}
          {/* Normal is what every repair is until someone says otherwise, so it goes unsaid. */}
          {asPriority(priority) === "NORMAL" ? null : (
            <MetaChip tone={asPriority(priority) === "URGENT" ? "alert" : "neutral"}>{priorityWords(priority)}</MetaChip>
          )}
          {extras}
        </div>

        {/* Who it is for, with the phone one tap away. */}
        <div className="col-span-3 flex flex-col gap-2 sm:col-span-2 sm:col-start-2 sm:row-start-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1">
          <Link
            href={`/customers/${customer.id}`}
            data-touch-control
            className="inline-flex min-h-10 min-w-0 items-center gap-2 rounded-lg text-[15px] font-semibold text-accent-soft-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <User aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 break-words">{customer.name}</span>
          </Link>
          {phone ? (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:items-center">
              <Button asChild variant="outline" className="h-12 gap-2 px-3.5 text-[14px] sm:h-10 [&_svg]:size-4">
                <a href={phone.tel} aria-label={`Call ${phone.display}`}>
                  <Phone aria-hidden />
                  {/* One line: a phone shows the number beside the handset, which is the word enough. */}
                  <span className="max-sm:sr-only">Call</span>
                  <span className="rf-num font-semibold sm:font-medium">{phone.display}</span>
                </a>
              </Button>
              <Button asChild variant="outline" className="h-12 px-3.5 text-[14px] sm:h-10 [&_svg]:size-4">
                <a href={phone.sms} aria-label={`Text ${phone.display}`}>
                  <MessageSquare aria-hidden />
                  Text
                </a>
              </Button>
            </div>
          ) : (
            <span className="text-[14px] text-muted-foreground">No phone on file</span>
          )}
        </div>

        {more ? <div className="col-start-3 row-start-1 self-start max-sm:hidden">{more}</div> : null}
      </div>
    </header>
  );
}
