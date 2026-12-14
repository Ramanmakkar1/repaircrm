import { NextResponse } from "next/server";

import { withDesktop } from "@/lib/desktop/auth";
import { searchCustomers } from "@/lib/diagnostics/store";

/** GET /api/desktop/customers?q= — customers to start a new repair for. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = withDesktop(async (request, auth) => {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json({ data: await searchCustomers(auth.shopId, q) });
});
