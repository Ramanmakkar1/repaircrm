import { Mic } from "lucide-react";

import { SceneImage } from "@/components/stage/scene";
import { AI_PROMPT_DEMOS } from "./data";
import { Band, Reveal, SectionHead } from "./section";

/** The shop helper: one sentence, three things to ask it, and one big picture. */
export function AiAssistantSection() {
  return (
    <Band tone="light" id="assistant" labelledBy="assistant-heading">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14">
        <div>
          <SectionHead
            id="assistant-heading"
            align="left"
            eyebrow="AI & voice shop assistant"
            title="Ask your counter anything, hands-free at the bench."
            lede="Look up overdue jobs, ready pickups and low stock, or draft a customer update, by typing or speaking, within each person's permissions."
          />
          <Reveal className="mt-7">
            <p className="text-label font-semibold uppercase tracking-[0.06em]" style={{ color: "var(--lp-faint)" }}>
              Try asking
            </p>
            <ul className="mt-3 flex flex-col gap-2.5">
              {AI_PROMPT_DEMOS.map((demo) => (
                <li key={demo.id} className="lp-ask">
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  &ldquo;{demo.prompt}&rdquo;
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
        <Reveal delay={80}>
          <SceneImage name="assistant" variant="card" sizes="(min-width: 1024px) 620px, 94vw" describe />
        </Reveal>
      </div>
    </Band>
  );
}
