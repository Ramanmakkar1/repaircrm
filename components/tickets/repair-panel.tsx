import * as React from "react";
import Link from "next/link";
import { MessageSquare, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ACTIONS } from "@/components/ui/icons";
import { formatCents } from "@/lib/money";
import { JobActionsProvider } from "./job-actions";
import { JobPrimaryAction } from "./job-primary-action";
import { phoneLinks } from "./job-screen-logic";
import type { RepairPanelData } from "./repair-panel-data";
import { isReadyForPickup } from "./ticket-meta";
import { LiveStatusBadge, TicketStatusScope } from "./ticket-status";

/**
 * What the side panel on the Repairs board says about one repair: where it
 * stands, its next step, the problem, the bill (only for someone who sees
 * money), the customer one tap from a call or a text, and the way to the full
 * repair page for everything else.
 *
 * "Next step" is the repair screen's own big button (`JobPrimaryAction` inside
 * `JobActionsProvider`, fed by the same loadJobActionContext), so Start, Mark
 * ready, Take payment and Hand over do exactly what they do on the repair page,
 * sheets and all. The panel only lays them out.
 *
 * A Server Component: the page renders it inside the client RepairSheet.
 */
export function RepairPanel({ panel, easy = false }: { panel: RepairPanelData; easy?: boolean }) {
  const dial = phoneLinks(panel.customer.phone);
  const { primary, provider, actionPair } = panel.job;
  // No big button: say why, rather than leaving a heading over nothing.
  const noStep = actionPair.primary
    ? null
    : !primary.seesMoney && isReadyForPickup(panel.status)
      ? "The front desk hands it over and takes the payment."
      : primary.pickedUp
        ? "It has gone home. Nothing left to do here."
        : "Nothing to do here right now.";
  // Both are the 40px control with a mouse; Easy's `xl` lifts to 48px on a touch screen.
  const tall = easy ? "xl" : "lg";

  return (
    <TicketStatusScope status={panel.status}>
      <JobActionsProvider {...provider}>
        <div className="flex min-h-full flex-col">
          <div className="flex flex-col gap-5 px-5 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <LiveStatusBadge status={panel.status} className="py-1 text-label" />
              {panel.due ? (
                // Red only once it is late, the same as the card.
                <span className={cn("rf-num text-label font-medium", panel.due.alert ? "text-destructive" : "text-muted-foreground")}>
                  {panel.due.label}
                </span>
              ) : null}
              <span className="text-label text-muted-foreground">{panel.tech ? `With ${panel.tech}` : "Not assigned"}</span>
            </div>

            <PanelSection title="Next step">
              <JobPrimaryAction {...primary} placement="inline" />
              {noStep ? <p className="text-body text-muted-foreground">{noStep}</p> : null}
            </PanelSection>

            <PanelSection title="Problem">
              <p className="whitespace-pre-wrap text-body text-foreground">{panel.subject}</p>
              {panel.notes ? <p className="whitespace-pre-wrap text-label text-muted-foreground">{panel.notes}</p> : null}
            </PanelSection>

            {panel.bill ? (
              <PanelSection title="Bill">
                {panel.bill.lines.length === 0 ? (
                  <p className="text-body text-muted-foreground">Nothing billed yet.</p>
                ) : (
                  <dl className="flex flex-col divide-y divide-border rounded-xl border border-border">
                    {panel.bill.lines.map((line) => (
                      <div key={line.id} className="flex items-baseline justify-between gap-3 px-3.5 py-2.5">
                        <dt className="min-w-0 text-body text-foreground">
                          {line.description}
                          {line.quantity !== 1 ? <span className="rf-num text-muted-foreground"> × {line.quantity}</span> : null}
                        </dt>
                        <dd className="rf-num shrink-0 text-body text-foreground">{formatCents(line.amountCents)}</dd>
                      </div>
                    ))}
                    {panel.bill.taxCents > 0 ? (
                      <div className="flex items-baseline justify-between gap-3 px-3.5 py-2.5">
                        <dt className="text-body text-muted-foreground">Tax</dt>
                        <dd className="rf-num text-body text-muted-foreground">{formatCents(panel.bill.taxCents)}</dd>
                      </div>
                    ) : null}
                    <div className="flex items-baseline justify-between gap-3 px-3.5 py-3">
                      <dt className="text-body font-semibold text-foreground">Total</dt>
                      <dd className="rf-num text-body font-semibold text-foreground">{formatCents(panel.bill.totalCents)}</dd>
                    </div>
                  </dl>
                )}
              </PanelSection>
            ) : null}

            <PanelSection title="Customer">
              <Link
                href={`/customers/${panel.customer.id}`}
                className="w-fit text-body font-semibold text-accent-soft-foreground hover:underline"
              >
                {panel.customer.name}
              </Link>
              {dial ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild variant="outline" size={tall}>
                    <a href={dial.tel} aria-label={`Call ${dial.display}`}>
                      <Phone aria-hidden />
                      Call
                    </a>
                  </Button>
                  <Button asChild variant="outline" size={tall}>
                    <a href={dial.sms} aria-label={`Text ${dial.display}`}>
                      <MessageSquare aria-hidden />
                      Text
                    </a>
                  </Button>
                  <span className="rf-num text-label text-muted-foreground">{dial.display}</span>
                </div>
              ) : (
                <p className="text-label text-muted-foreground">No phone number on file.</p>
              )}
            </PanelSection>
          </div>

          <div className="sticky bottom-0 mt-auto border-t border-border bg-surface px-5 py-3">
            <Button asChild variant="outline" size={easy ? "xl" : "default"} className="w-full">
              <Link href={`/tickets/${panel.id}`}>
                <ACTIONS.openExternal aria-hidden />
                Open full page
              </Link>
            </Button>
          </div>
        </div>
      </JobActionsProvider>
    </TicketStatusScope>
  );
}

function PanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-label font-semibold text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
