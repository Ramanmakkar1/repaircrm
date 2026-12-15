"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

/**
 * The one-shot toast a redirecting billing action asks for (`?flash=…`), with
 * the words worked out on the server (they name the documents). The param is
 * then dropped, keeping every other one (`?tab=`, `?from=`), so a refresh does
 * not repeat it. Same pattern as the customer and stock flash toasts.
 */
export function BillingFlashToast({ message }: { message: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const fired = React.useRef(false);

  React.useEffect(() => {
    if (fired.current || !message) return;
    fired.current = true;
    toast.success(message);
    const next = new URLSearchParams(window.location.search);
    next.delete("flash");
    const search = next.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }, [message, pathname, router]);

  return null;
}

/** The words for each flash the invoice page knows. Null for anything else. */
export function invoiceFlashMessage(flash: string | undefined, input: { invoiceNumber: number; quoteNumber: number | null }): string | null {
  if (flash === "from-quote") {
    return input.quoteNumber !== null
      ? `Quote #${input.quoteNumber} is now invoice #${input.invoiceNumber}.`
      : `Invoice #${input.invoiceNumber} created.`;
  }
  return null;
}
