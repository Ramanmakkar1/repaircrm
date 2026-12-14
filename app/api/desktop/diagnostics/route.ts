import { NextResponse } from "next/server";

import { desktopError, withDesktop } from "@/lib/desktop/auth";
import { diagnosticUploadSchema } from "@/lib/diagnostics/schema";
import { createDiagnostic } from "@/lib/diagnostics/store";

/**
 * POST /api/desktop/diagnostics — the PC app saving one phone health check.
 *
 * Body: { ticketId?, customerId?, readings, staffChecks, notes?, appVersion? }
 * (lib/diagnostics/schema.ts). The server evaluates the readings itself; the
 * PC's own verdicts are not part of the request. The ticket and customer are
 * looked up inside the token's shop, so another shop's id is a 404.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 64 * 1024;

export const POST = withDesktop(async (request, auth) => {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return desktopError(413, "too_large", "That report is too large.");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return desktopError(413, "too_large", "That report is too large.");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return desktopError(400, "invalid_request", "Send JSON.");
  }
  const parsed = diagnosticUploadSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return desktopError(400, "invalid_request", issue ? `${issue.path.join(".")}: ${issue.message}` : "Invalid report.");
  }

  const result = await createDiagnostic(
    { shopId: auth.shopId, userId: auth.userId, deviceId: auth.deviceId },
    parsed.data,
  );
  if (!result.ok) {
    return desktopError(404, result.error, result.error === "ticket_not_found" ? "That repair was not found." : "That customer was not found.");
  }

  return NextResponse.json(
    {
      data: {
        id: result.id,
        ticketId: result.ticketId,
        summary: result.summary,
        reportPath: `/print/diagnostics/${result.id}`,
        ticketPath: result.ticketId ? `/tickets/${result.ticketId}` : null,
      },
    },
    { status: 201 },
  );
});
