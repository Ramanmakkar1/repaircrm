import { SceneImage } from "@/components/stage/scene";
import { Band, Reveal, SectionHead } from "./section";

const STEPS = [
  {
    scene: "checkin",
    title: "1. Walk-in check-in",
    body: "Customers scan a counter QR or tap a lobby tablet to log their device, issue and contact details straight into your queue.",
  },
  {
    scene: "updates",
    title: "2. Live status & quote approval",
    body: "A private link shows real-time bench progress, and customers approve revised quotes right on their phone.",
  },
  {
    scene: "pickup",
    title: "3. Fast pickup & payment",
    body: "Scan the pickup tag, settle the balance by card or cash and hand back the device with a digital or printed warranty receipt.",
  },
] as const;

/** The customer's side, in three glossy scenes on the dark stage. */
export function CustomerShowcase() {
  return (
    <Band tone="dark" id="customer-screens" labelledBy="customer-flow-heading">
      <SectionHead
        id="customer-flow-heading"
        title="Customers check themselves in, approve quotes and pick up faster."
        lede="Fewer status calls and no paper clipboards: every customer step lands in your counter queue."
      />
      <ol className="mt-10 grid grid-cols-1 gap-5 sm:mt-14 md:grid-cols-3 lg:gap-6">
        {STEPS.map((step, i) => (
          <Reveal as="li" key={step.title} delay={i * 80} className="lp-step-card">
            <SceneImage name={step.scene} variant="bare" className="w-full" sizes="(min-width: 768px) 380px, 92vw" />
            <div className="p-5 sm:p-6">
              <h3 className="text-lead font-bold tracking-[-0.015em]">{step.title}</h3>
              <p className="lp-band-muted mt-2 text-body leading-relaxed">{step.body}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </Band>
  );
}
