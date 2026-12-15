/**
 * The words for the one-shot toasts the billing pages show after a redirect
 * (`?flash=…`, rendered by flash-toast.tsx). Plain module: the invoice page
 * is a Server Component and works the words out itself.
 */

/** The words for each flash the invoice page knows. Null for anything else. */
export function invoiceFlashMessage(flash: string | undefined, input: { invoiceNumber: number; quoteNumber: number | null }): string | null {
  if (flash === "from-quote") {
    return input.quoteNumber !== null
      ? `Quote #${input.quoteNumber} is now invoice #${input.invoiceNumber}.`
      : `Invoice #${input.invoiceNumber} created.`;
  }
  return null;
}
