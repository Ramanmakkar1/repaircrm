import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth";
import { poFileName, purchaseOrderCsv, purchaseOrderPdf } from "@/lib/suppliers/po-document";
import { loadPurchaseOrderDoc } from "@/lib/suppliers/service";

/**
 * The purchase order as the supplier gets it: `?format=pdf` or `?format=csv`.
 * The same bytes the "Email to supplier" button attaches, for a shop that
 * orders through the supplier's website or wants to attach it themselves.
 * Owner only, like every purchasing screen; scoped to the session's shop.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  const { id } = await params;
  const doc = await loadPurchaseOrderDoc(session.shopId, id);
  if (!doc) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "pdf";
  const body = format === "csv" ? purchaseOrderCsv(doc) : purchaseOrderPdf(doc);
  return new NextResponse(body as BodyInit, {
    headers: {
      "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/pdf",
      "Content-Disposition": `${format === "csv" ? "attachment" : "inline"}; filename="${poFileName(doc, format)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
