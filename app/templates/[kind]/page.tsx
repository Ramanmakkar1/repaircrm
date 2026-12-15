import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PRINT_BASE_CSS } from "@/components/billing/print-styles";
import { PrintToolbar } from "@/components/billing/print-toolbar";
import type { TemplateKind } from "@/components/marketing/content/guides";
import { RepairTemplateSheet, TEMPLATE_GUIDE } from "@/components/marketing/repair-templates";

/**
 * The free blank templates as bare sheets, ready for Print / Save as PDF. The
 * indexable page is the guide each one belongs to; this copy stays out of
 * search (the root layout's default) and points back to it.
 */

export const dynamicParams = false;

const KINDS = Object.keys(TEMPLATE_GUIDE) as TemplateKind[];

export function generateStaticParams() {
  return KINDS.map((kind) => ({ kind }));
}

type Props = { params: Promise<{ kind: string }> };

function asKind(value: string): TemplateKind | null {
  return (KINDS as string[]).includes(value) ? (value as TemplateKind) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const kind = asKind((await params).kind);
  if (!kind) return {};
  const guide = TEMPLATE_GUIDE[kind];
  return {
    title: `${guide.title} (print) · Repairs helper`,
    robots: { index: false, follow: true },
  };
}

export default async function TemplatePrintPage({ params }: Props) {
  const kind = asKind((await params).kind);
  if (!kind) notFound();
  const guide = TEMPLATE_GUIDE[kind];
  return (
    <div className="print-root">
      <style>{PRINT_BASE_CSS}</style>
      <PrintToolbar backHref={`/guides/${guide.slug}`} backLabel="Back to the guide" title={guide.title} />
      <main>
        <h1 className="sr-only">{guide.title}</h1>
        <RepairTemplateSheet kind={kind} />
      </main>
    </div>
  );
}
