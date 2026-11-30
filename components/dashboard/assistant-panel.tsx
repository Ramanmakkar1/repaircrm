"use client";

import { Mic, Sparkles } from "lucide-react";
import { OPEN_SHOP_ASSISTANT, type OpenShopAssistantDetail } from "@/components/assistant/assistant-events";
import { cn } from "@/components/ui/cn";

function openAssistant(detail: OpenShopAssistantDetail = {}) {
  window.dispatchEvent(new CustomEvent(OPEN_SHOP_ASSISTANT, { detail }));
}

const PROMPTS = ["Which repairs are late?", "Find iPhone screens", "What is low in stock?"];

/**
 * The assistant, kept small: a place to start talking or typing and three
 * questions people ask every day. It opens the same assistant as the button
 * at the bottom of every screen; it is not the point of this page.
 */
export function AssistantPanel({ className }: { className?: string }) {
  return (
    <section aria-labelledby="assistant-title" className={cn("flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4", className)}>
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
          <Sparkles className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 id="assistant-title" className="text-[15px] font-semibold leading-tight">
            Ask Repairs helper
          </h2>
          <p className="text-[13px] text-muted-foreground">Repairs, stock or customers. Speak or type.</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Speak to Repairs helper"
          onClick={() => openAssistant({ voice: true })}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground hover:brightness-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Mic className="size-[18px]" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => openAssistant()}
          className="h-10 min-w-0 flex-1 rounded-lg border border-border px-3 text-left text-[14px] text-muted-foreground hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Type or speak…
        </button>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button
              type="button"
              onClick={() => openAssistant({ prompt })}
              className="min-h-8 rounded-lg border border-border px-2.5 py-1 text-left text-[13px] font-medium hover:border-ring hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
