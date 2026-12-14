import { CheckCircle2, CreditCard, QrCode, Smartphone } from "lucide-react";

import { SceneImage } from "@/components/stage/scene";

export function CustomerShowcase() {
  return (
    <section
      id="customer-screens"
      aria-labelledby="customer-flow-heading"
      className="scroll-mt-24 py-20 sm:py-24 lg:py-28"
    >
      <div className="lp-container">
        <div className="mx-auto max-w-[680px] text-center">
          <h2
            id="customer-flow-heading"
            className="font-extrabold tracking-[-0.03em]"
            style={{
              fontSize: "clamp(1.95rem, 3.6vw, 2.85rem)",
              lineHeight: 1.12,
              color: "var(--lp-ink)",
            }}
          >
            Customers check themselves in, approve quotes, and pick up faster.
          </h2>
          <p
            className="mt-4 text-[16.5px] leading-[1.6] sm:text-[17.5px]"
            style={{ color: "var(--lp-muted)" }}
          >
            Fewer status-check phone calls and zero paper intake clipboards—every
            customer step connects directly to your counter queue.
          </p>
        </div>

        {/* 3 clean visual steps */}
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Step 1 */}
          <article className="lp-card lp-card-hover flex flex-col justify-between overflow-hidden p-6">
            <SceneImage name="checkin" variant="bare" className="-mx-6 -mt-6 mb-5 aspect-[16/9] overflow-hidden bg-[#0b1120] [&_img]:h-full [&_img]:object-cover" />
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
                  style={{
                    backgroundColor: "var(--lp-accent-soft)",
                    color: "var(--lp-accent-ink)",
                  }}
                >
                  <QrCode className="h-5 w-5" aria-hidden="true" />
                </span>
                <span
                  className="text-caption font-semibold"
                  style={{ color: "var(--lp-faint)" }}
                >
                  Lobby QR
                </span>
              </div>
              <h3
                className="mt-4 text-[18.5px] font-bold tracking-[-0.015em]"
                style={{ color: "var(--lp-ink)" }}
              >
                1. Walk-in Check-in
              </h3>
              <p
                className="mt-2 text-body leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Customers scan a counter QR or tap a lobby iPad to log their
                device, issue, and contact info straight into your queue.
              </p>
            </div>

            <div
              className="mt-6 rounded-[14px] border p-4 text-label"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
              }}
            >
              <div className="font-bold" style={{ color: "var(--lp-ink)" }}>
                Walk-in Check-in · Step 2 of 2
              </div>
              <div
                className="mt-2.5 space-y-2 rounded-[10px] border p-3"
                style={{
                  backgroundColor: "var(--lp-card)",
                  borderColor: "var(--lp-border)",
                }}
              >
                <div className="flex justify-between gap-2">
                  <span style={{ color: "var(--lp-faint)" }}>Device</span>
                  <span
                    className="font-semibold"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    Nintendo Switch OLED
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: "var(--lp-faint)" }}>Fault</span>
                  <span
                    className="font-semibold"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    Won&apos;t charge (USB-C)
                  </span>
                </div>
              </div>
            </div>
          </article>

          {/* Step 2 */}
          <article className="lp-card lp-card-hover flex flex-col justify-between overflow-hidden p-6">
            <SceneImage name="updates" variant="bare" className="-mx-6 -mt-6 mb-5 aspect-[16/9] overflow-hidden bg-[#0b1120] [&_img]:h-full [&_img]:object-cover" />
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
                  style={{
                    backgroundColor: "var(--lp-accent-soft)",
                    color: "var(--lp-accent-ink)",
                  }}
                >
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </span>
                <span
                  className="text-caption font-semibold"
                  style={{ color: "var(--lp-faint)" }}
                >
                  Customer phone link
                </span>
              </div>
              <h3
                className="mt-4 text-[18.5px] font-bold tracking-[-0.015em]"
                style={{ color: "var(--lp-ink)" }}
              >
                2. Live Status &amp; Quote Approval
              </h3>
              <p
                className="mt-2 text-body leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Send a portal link so customers watch real-time bench progress
                and approve revised repair quotes directly on their phone.
              </p>
            </div>

            <div
              className="mt-6 rounded-[14px] border p-4 text-label"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold" style={{ color: "var(--lp-ink)" }}>
                  Quote #RH-1042
                </span>
                <span
                  className="lp-nums font-bold"
                  style={{ color: "var(--lp-accent-ink)" }}
                >
                  $160.00
                </span>
              </div>
              <div
                className="mt-3 flex items-center justify-center gap-1.5 rounded-[10px] py-2 font-semibold"
                style={{
                  backgroundColor: "var(--lp-green-bg)",
                  color: "var(--lp-green-fg)",
                }}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Approved on customer&apos;s phone
              </div>
            </div>
          </article>

          {/* Step 3 */}
          <article className="lp-card lp-card-hover flex flex-col justify-between overflow-hidden p-6">
            <SceneImage name="pickup" variant="bare" className="-mx-6 -mt-6 mb-5 aspect-[16/9] overflow-hidden bg-[#0b1120] [&_img]:h-full [&_img]:object-cover" />
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
                  style={{
                    backgroundColor: "var(--lp-accent-soft)",
                    color: "var(--lp-accent-ink)",
                  }}
                >
                  <CreditCard className="h-5 w-5" aria-hidden="true" />
                </span>
                <span
                  className="text-caption font-semibold"
                  style={{ color: "var(--lp-faint)" }}
                >
                  POS &amp; Handover
                </span>
              </div>
              <h3
                className="mt-4 text-[18.5px] font-bold tracking-[-0.015em]"
                style={{ color: "var(--lp-ink)" }}
              >
                3. Fast Pickup &amp; Payment
              </h3>
              <p
                className="mt-2 text-body leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Scan the pickup tag, settle the remaining balance by card or
                cash, and hand over the device with a clean digital or printed
                warranty receipt.
              </p>
            </div>

            <div
              className="mt-6 rounded-[14px] border p-4 text-label"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold" style={{ color: "var(--lp-ink)" }}>
                  Receipt #INV-4092
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                  style={{
                    backgroundColor: "var(--lp-green-bg)",
                    color: "var(--lp-green-fg)",
                  }}
                >
                  Paid
                </span>
              </div>
              <div
                className="lp-nums mt-2 flex items-center justify-between gap-2"
                style={{ color: "var(--lp-muted)" }}
              >
                <span>iPhone 15 Screen · 90d warranty</span>
                <span
                  className="shrink-0 font-bold"
                  style={{ color: "var(--lp-ink)" }}
                >
                  $219.00
                </span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
