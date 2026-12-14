"use client";

import * as React from "react";
import { Check, EyeOff, MessageSquare, Timer } from "lucide-react";

import {
  formatMoney,
  getPart,
  getSelectedRepair,
  isLow,
  lowerFirst,
  stageOf,
  type DemoRepair,
} from "@/lib/demo-story";
import { useCoach } from "../coach";
import { Card, DeviceGlyph, ScreenHeader, StagePill, StatusTrack, type ScreenProps } from "./shared";

interface NextAction {
  kind: "button" | "waiting" | "note" | "done";
  label?: string;
  onClick?: () => void;
  helper: string;
  secondary?: { label: string; onClick: () => void };
}

function useNextAction({ state, preset, dispatch }: ScreenProps, repair: DemoRepair): NextAction {
  const isTech = state.role === "tech";
  const first = repair.customerFirst;
  const price = formatMoney(repair.priceCents);
  const part = getPart(state, repair.partId);

  switch (repair.status) {
    case "New":
      if (repair.quote === "draft") {
        return isTech
          ? { kind: "note", helper: "The front desk sends the quote. You'll see it here once it's approved." }
          : {
              kind: "button",
              label: `Text quote to ${first}`,
              onClick: () => dispatch({ type: "sendQuote", repairId: repair.id }),
              helper: `${first} gets a link to approve ${price} from their phone.`,
            };
      }
      if (repair.quote === "sent") {
        return {
          kind: "waiting",
          helper: `Waiting for ${first} to approve. It updates here the moment they tap Approve.`,
          secondary: state.phone.open
            ? undefined
            : { label: `Show ${first}'s phone`, onClick: () => dispatch({ type: "phoneShow" }) },
        };
      }
      return {
        kind: "button",
        label: "Start repair",
        onClick: () => dispatch({ type: "startRepair", repairId: repair.id }),
        helper: `Assigns ${repair.tech ?? preset.techName} and takes the ${part ? lowerFirst(part.name) : "part"} off stock.`,
      };
    case "In Progress":
      return {
        kind: "button",
        label: "Mark ready for pickup",
        onClick: () => dispatch({ type: "markReady", repairId: repair.id }),
        helper: `${first} gets a text the moment you tap it.`,
      };
    case "Waiting for Parts":
      return part && part.qty > 0
        ? {
            kind: "button",
            label: "Resume repair",
            onClick: () => dispatch({ type: "resumeRepair", repairId: repair.id }),
            helper: `The ${lowerFirst(part.name)} is in stock now.`,
          }
        : {
            kind: "note",
            helper: `Waiting for a ${part ? lowerFirst(part.name) : "part"}. Order it from ${preset.labels.stock}.`,
            secondary: { label: `Go to ${preset.labels.stock}`, onClick: () => dispatch({ type: "navigate", view: "stock" }) },
          };
    case "Ready for Pickup":
      if (isTech) return { kind: "note", helper: "Ready. The front desk takes payment and hands it back." };
      return repair.paid
        ? {
            kind: "button",
            label: "Hand over to customer",
            onClick: () => dispatch({ type: "handOver", repairId: repair.id }),
            helper: `Paid by ${repair.method ?? "card"}.`,
          }
        : {
            kind: "button",
            label: `Take payment ${price}`,
            onClick: () => dispatch({ type: "openPayment", repairId: repair.id }),
            helper: "Card, cash or anything else.",
          };
    case "Resolved":
      return {
        kind: "done",
        helper: isTech
          ? `Collected by ${first}.`
          : `Paid ${price} by ${repair.method ?? "card"}. ${first} got a receipt and a review request.`,
      };
  }
}

export function RepairScreen(props: ScreenProps) {
  const { state, preset, dispatch } = props;
  const coach = useCoach();
  const repair = getSelectedRepair(state);
  if (!repair) return null;
  return <RepairBody {...props} repair={repair} coach={coach} preset={preset} dispatch={dispatch} />;
}

function RepairBody({
  state,
  preset,
  dispatch,
  repair,
  coach,
}: ScreenProps & { repair: DemoRepair; coach: ReturnType<typeof useCoach> }) {
  const isTech = state.role === "tech";
  const next = useNextAction({ state, preset, dispatch }, repair);
  const stage = stageOf(repair);
  const part = getPart(state, repair.partId);
  const showTimeSkip = state.lastEvent?.kind === "ready" && repair.status === "Ready for Pickup";
  const fromRepairs = repair.id !== state.storyRepairId;

  return (
    <div className="mx-auto w-full max-w-[940px]">
      <ScreenHeader
        back={{
          label: fromRepairs ? preset.labels.repairs : "Counter",
          onClick: () => dispatch({ type: "navigate", view: fromRepairs ? "repairs" : "counter" }),
        }}
        title={`#${repair.number} · ${repair.device}`}
        subtitle={`${repair.customer} · ${repair.problem}`}
        right={<StagePill stage={stage} className="mt-6" />}
        sticky
      />

      {showTimeSkip ? (
        <div
          key={`skip-${state.lastEvent?.seq}`}
          className="demo-fade-up mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-bold"
          style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-muted)" }}
        >
          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
          40 minutes later
        </div>
      ) : null}

      <div className="grid gap-4 @[720px]/app:grid-cols-[1.35fr_1fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <StatusTrack stage={stage} />
          </Card>

          <Card title="Next step">
            {next.kind === "button" ? (
              <>
                <button
                  type="button"
                  {...coach("repair-primary")}
                  onClick={next.onClick}
                  className="demo-btn-primary h-[52px] w-full cursor-pointer px-4 text-[15.5px]"
                >
                  {next.label}
                </button>
                <p className="mt-2.5 text-[13px] leading-snug" style={{ color: "var(--lp-muted)" }}>
                  {next.helper}
                </p>
              </>
            ) : next.kind === "waiting" ? (
              <div className="flex items-start gap-3">
                <span className="demo-dot-pulse mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: "var(--lp-violet-fg)" }} aria-hidden="true" />
                <p className="text-[14px] font-semibold leading-snug" style={{ color: "var(--lp-ink)" }}>
                  {next.helper}
                </p>
              </div>
            ) : next.kind === "done" ? (
              <div className="flex items-start gap-3">
                <span
                  className="demo-pop inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: "var(--lp-green-bg)", color: "var(--lp-green-fg)" }}
                >
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[15px] font-bold" style={{ color: "var(--lp-ink)" }}>
                    Collected
                  </p>
                  <p className="mt-0.5 text-[13px] leading-snug" style={{ color: "var(--lp-muted)" }}>
                    {next.helper}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[14px] leading-snug" style={{ color: "var(--lp-muted)" }}>
                {next.helper}
              </p>
            )}
            {next.secondary ? (
              <button
                type="button"
                onClick={next.secondary.onClick}
                className="demo-btn-quiet mt-3 h-10 cursor-pointer px-3.5 text-[13.5px]"
              >
                {next.secondary.label}
              </button>
            ) : null}
          </Card>

          <Card title="Quote">
            {isTech ? (
              <p className="flex items-center gap-2 text-[13.5px]" style={{ color: "var(--lp-muted)" }}>
                <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                Prices are hidden for technicians.
              </p>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-[14px] font-semibold" style={{ color: "var(--lp-ink)" }}>
                  {repair.problem}
                </span>
                <span className="lp-nums text-[16px] font-extrabold" style={{ color: "var(--lp-ink)" }}>
                  {formatMoney(repair.priceCents)}
                </span>
              </div>
            )}
            <p
              key={repair.quote}
              className="demo-fade-up mt-2 flex items-center gap-1.5 text-[13px] font-semibold"
              style={{
                color:
                  repair.quote === "approved"
                    ? "var(--lp-green-fg)"
                    : repair.quote === "sent"
                      ? "var(--lp-violet-fg)"
                      : "var(--lp-faint)",
              }}
            >
              {repair.quote === "approved" ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> Approved by {repair.customerFirst}
                </>
              ) : repair.quote === "sent" ? (
                <>
                  <MessageSquare className="h-4 w-4" aria-hidden="true" /> Texted to {repair.customerFirst}
                </>
              ) : (
                "Not sent yet"
              )}
            </p>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Device">
            <div className="flex items-center gap-3">
              <span
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px]"
                style={{ backgroundColor: "var(--lp-surface)", color: "var(--lp-ink)" }}
              >
                <DeviceGlyph icon={repair.deviceIcon} className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-bold" style={{ color: "var(--lp-ink)" }}>
                  {repair.device}
                </p>
                <p className="truncate text-[12.5px]" style={{ color: "var(--lp-faint)" }}>
                  {repair.tech ? `Tech: ${repair.tech}` : "Not started"} · {repair.due}
                </p>
              </div>
            </div>
          </Card>

          {part ? (
            <Card title="Parts">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold" style={{ color: "var(--lp-ink)" }}>
                    {part.name}
                  </p>
                  <p className="text-[12.5px]" style={{ color: repair.partUsed ? "var(--lp-green-fg)" : "var(--lp-faint)" }}>
                    {repair.partUsed ? "1 used on this repair" : "Comes off stock when the repair starts"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11.5px] font-semibold" style={{ color: "var(--lp-faint)" }}>
                    In stock
                  </p>
                  <p className="lp-nums overflow-hidden text-[22px] font-extrabold leading-tight" style={{ color: isLow(part) ? "var(--lp-red-fg)" : "var(--lp-ink)" }}>
                    <span key={part.qty} className="demo-roll">
                      {part.qty}
                    </span>
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          <Card title="Activity">
            <ol className="flex flex-col gap-2.5">
              {[...repair.activity]
                .filter((entry) => !isTech || !/\$|^Paid/.test(entry.text))
                .reverse()
                .slice(0, 5)
                .map((entry, i) => (
                <li key={entry.id} className={`flex items-baseline gap-2.5 ${i === 0 ? "demo-fade-up" : ""}`}>
                  <span className="lp-nums w-[58px] shrink-0 text-[11.5px] font-semibold" style={{ color: "var(--lp-faint)" }}>
                    {entry.time}
                  </span>
                  <span className="min-w-0 text-[13px] leading-snug" style={{ color: i === 0 ? "var(--lp-ink)" : "var(--lp-muted)", fontWeight: i === 0 ? 600 : 500 }}>
                    {entry.text}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
