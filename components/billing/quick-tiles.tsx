"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/components/ui/cn";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ACTIONS } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/page-header";
import { copyText } from "./send-links";
import { runReceipt, type ReceiptAction } from "./send-receipt";
import { TILE_CLASS } from "./tile-style";

/**
 * The two tiles on a bill that do something in place instead of going
 * somewhere: copy the customer's link, and email the receipt.
 *
 * Both reuse what the page already had. The link is the same frictionless view
 * URL the Share tab hands out (and `copyText` is the same clipboard routine,
 * with its fallback for a shop running on plain http), and the receipt goes
 * through the same server action, with the same toast, as the "Email receipt"
 * line in the More menu.
 */

/** A draft's link lands the customer on "link expired", so never promise it opens. */
function copiedToast(draft: boolean) {
  if (draft) toast.warning("Link copied, but it only opens once this is marked as sent. Press Send first.");
  else toast.success("Link copied. It opens their page with no sign-in.");
}

/** Copies the document's view link. Says "Copied" for two seconds, then goes back. */
export function CopyLinkTile({ url, label = "Copy link", inMore = false, draft = false }: { url: string; /** A draft's link does not open for the customer yet. */ draft?: boolean; label?: string; /** A phone has it in the More menu instead. */ inMore?: boolean }) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    const ok = await copyText(url);
    if (!ok) {
      toast.error("Couldn't reach the clipboard. The link is on the Share tab.");
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
    copiedToast(draft);
  }

  return (
    <button type="button" className={TILE_CLASS} data-phone-hide={inMore ? "" : undefined} onClick={() => void copy()}>
      {copied ? <Check aria-hidden className="text-status-resolved-fg" /> : <ACTIONS.copyLink aria-hidden />}
      {copied ? "Copied" : label}
    </button>
  );
}

/** The same copy, as a line of the More menu: a phone's action row holds four actions, and this is the fifth. */
export function CopyLinkMenuItem({ url }: { url: string }) {
  return (
    <DropdownMenuItem
      className="sm:hidden"
      onSelect={() => {
        void copyText(url).then((ok) =>
          ok ? copiedToast(false) : toast.error("Couldn't reach the clipboard. The link is on the Share tab."),
        );
      }}
    >
      <ACTIONS.copyLink className="size-4 text-muted-foreground" />
      Copy link
    </DropdownMenuItem>
  );
}

/**
 * Emails the receipt for a paid invoice.
 *
 * When the customer cannot be emailed the tile still answers: a finger has no
 * hover to show a tooltip, so the reason arrives as a message instead of
 * living in a title nobody can read on a tablet.
 */
export function EmailReceiptTile({
  invoiceId,
  action,
  blockedReason,
  className,
}: {
  invoiceId: string;
  action: ReceiptAction;
  /** Why the customer cannot be emailed, or null. */
  blockedReason: string | null;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function send() {
    if (blockedReason) {
      toast.warning(blockedReason);
      return;
    }
    setBusy(true);
    try {
      await runReceipt(invoiceId, action);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className={cn(TILE_CLASS, className)} disabled={busy} onClick={() => void send()}>
      {busy ? <Loader2 aria-hidden className="animate-spin" /> : <ACTIONS.email aria-hidden />}
      {busy ? "Sending" : <ShortLabel short="Receipt">Send receipt</ShortLabel>}
    </button>
  );
}
