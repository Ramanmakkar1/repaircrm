"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

import { useAttention } from "@/components/shell/attention-provider";
import { SEARCH_INPUT_PROPS } from "@/components/ui/auto-focus";
import { ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { searchField } from "@/components/ui/search-field";
import { inboxHref, type InboxView } from "@/lib/inbox/messages";

const REFRESH_MS = 30_000;

/** New messages appear by themselves: the page asks again every half minute while it is on screen. */
export function InboxRefresh() {
  const router = useRouter();
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}

/** Keeps the menu and the bell in step with this page's own count. Renders nothing. */
export function InboxCountSync({ count }: { count: number }) {
  const attention = useAttention();
  const refresh = attention?.refresh;
  const shown = attention?.loaded ? attention.items.find((item) => item.key === "replies")?.count : undefined;
  const asked = React.useRef<number | null>(null);
  React.useEffect(() => {
    // Once per number, so two counts that differ for a moment cannot chase each other.
    if (shown === undefined || shown === count || asked.current === count) return;
    asked.current = count;
    refresh?.();
  }, [shown, count, refresh]);
  return null;
}

/** The search box: the address is the state (?q=), and it works as a plain form too. */
export function InboxSearch({ query, view }: { query: string; view: InboxView }) {
  const router = useRouter();
  const [value, setValue] = React.useState(query);
  const [last, setLast] = React.useState(query);
  if (last !== query) {
    setLast(query);
    setValue(query);
  }

  React.useEffect(() => {
    if (value.trim() === query.trim()) return;
    const timer = window.setTimeout(() => router.replace(inboxHref({ view, q: value.trim() }), { scroll: false }), 300);
    return () => window.clearTimeout(timer);
  }, [value, query, view, router]);

  const look = searchField(true);
  return (
    <form
      action="/inbox"
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        router.replace(inboxHref({ view, q: value.trim() }), { scroll: false });
      }}
    >
      {view === "all" ? <input type="hidden" name="view" value="all" /> : null}
      <ICONS.search aria-hidden className={look.icon} />
      <Input
        {...SEARCH_INPUT_PROPS}
        name="q"
        value={value}
        maxLength={100}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Name, phone or repair number"
        aria-label="Search messages by name, phone or repair number"
        className={`${look.input} [&::-webkit-search-cancel-button]:hidden`}
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Clear search"
          className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-12"
        >
          <X aria-hidden className="size-[18px]" />
        </button>
      ) : null}
    </form>
  );
}

/**
 * Opens a conversation at its newest message, and follows when a new one
 * arrives. Loading earlier messages leaves the last one alone, so it does not
 * move the page.
 */
export function ScrollToLatest({ last }: { last: string }) {
  const end = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    // After the router's own scroll to the top of a new page.
    const frame = window.requestAnimationFrame(() => {
      const box = end.current?.closest<HTMLElement>("[data-thread]");
      if (box && box.scrollHeight > box.clientHeight && getComputedStyle(box).overflowY === "auto") box.scrollTop = box.scrollHeight;
      else if (box && getComputedStyle(box).overflowY !== "auto") document.getElementById("inbox-reply")?.scrollIntoView({ block: "end" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [last]);
  return <div ref={end} />;
}
