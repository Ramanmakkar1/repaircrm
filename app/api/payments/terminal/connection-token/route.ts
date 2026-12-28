import { NextResponse } from "next/server";

import { requireMoneyUser } from "@/lib/money-guard";
import { createConnectionToken } from "@/lib/payments";

/**
 * POST /api/payments/terminal/connection-token
 *
 * Stripe's terminal.js needs a credential to talk to a reader, and this is the
 * only one it is ever given: a short-lived token scoped to one reader session.
 * The secret key stays on this server. That split is the entire security model
 * of Terminal, and it is why this endpoint exists rather than the register
 * holding a key.
 *
 * `requireMoneyUser` is the gate: owners and front desk take cards, a technician
 * gets a 404 (lib/money-access.ts). The shop is read from the session, so the
 * token is minted against the caller's own connected account and never one
 * named in the request.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST(): Promise<NextResponse> {
  const { shopId } = await requireMoneyUser();

  const result = await createConnectionToken(shopId);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason },
      { status: 400, headers: NO_STORE },
    );
  }

  return NextResponse.json({ secret: result.secret }, { headers: NO_STORE });
}
