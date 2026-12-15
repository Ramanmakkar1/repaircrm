import { NextResponse } from "next/server";
import { z } from "zod";

import { desktopError, withDesktop } from "@/lib/desktop/auth";
import { createTicketFromDesktop, searchTickets, ticketPickById } from "@/lib/diagnostics/store";

/**
 * /api/desktop/tickets
 *
 *   GET  ?q=   find the repair to attach a report to (number, name, phone…)
 *   GET  ?id=  one repair, when diagnostics is opened from its page in the app
 *   POST       start a new repair for an existing or new customer
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TICKET_ID = /^[A-Za-z0-9_-]{1,64}$/;

export const GET = withDesktop(async (request, auth) => {
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  if (id !== null) {
    if (!TICKET_ID.test(id)) return desktopError(400, "invalid_request", "That is not a repair id.");
    const ticket = await ticketPickById(auth.shopId, id);
    if (!ticket) return desktopError(404, "not_found", "That repair was not found in this shop.");
    return NextResponse.json({ data: ticket });
  }
  return NextResponse.json({ data: await searchTickets(auth.shopId, params.get("q") ?? "") });
});

const short = (max: number) => z.string().trim().max(max).nullable().optional();

const createSchema = z
  .object({
    customerId: z.string().trim().min(1).max(40).nullable().optional(),
    customer: z
      .object({
        firstName: z.string().trim().min(1, "First name is required").max(80),
        lastName: z.string().trim().max(80).default(""),
        phone: short(40),
        email: z.union([z.string().trim().email().max(200), z.literal("")]).nullable().optional(),
      })
      .nullable()
      .optional(),
    subject: z.string().trim().min(1, "Say what the repair is for").max(200),
    device: z.object({ make: short(60), model: short(80), serial: short(64) }).nullable().optional(),
  })
  .refine((v) => Boolean(v.customerId) || Boolean(v.customer), { message: "Pick a customer or add a new one" });

export const POST = withDesktop(async (request, auth) => {
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return desktopError(400, "invalid_request", parsed.error.issues[0]?.message ?? "Invalid request.");
  }
  const result = await createTicketFromDesktop(
    { shopId: auth.shopId, userId: auth.userId, deviceId: auth.deviceId },
    parsed.data,
  );
  if (!result.ok) {
    return desktopError(result.error === "customer_not_found" ? 404 : 400, result.error, "Pick a customer or add a new one.");
  }
  return NextResponse.json({ data: result.ticket }, { status: 201 });
});
