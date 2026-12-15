"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { z } from "zod";

import crypto from "node:crypto";

import { audit } from "@/lib/audit";
import { hashPassword, requireUser } from "@/lib/auth";
import { emailDriverName } from "@/lib/comms/config";
import { db } from "@/lib/db";
import { parseBps, parseCents } from "@/lib/money";
import { canManageSavedReplies, SAVED_REPLIES_REFUSED } from "@/lib/saved-replies-access";
import { percentProblem, priceProblem } from "@/lib/number-input";
import {
  INVITE_TTL_MS,
  issueResetToken,
  sendInviteEmail,
} from "@/lib/password-reset";
import { RESOLVED_STATUS, problemTypes as readProblemTypes } from "@/components/tickets/ticket-meta";
import {
  addDeviceKind,
  checkDeviceKinds,
  checkProblemTypes,
  cleanProblemPictures,
  cleanProblemRenames,
  defaultPictureKey,
  describeArrangement,
  deviceKindsFor,
  joinsArrangeBurst,
  problemPicturesFor,
  AUDIT_BURST_MINUTES,
  type SaveIntakeOptionsInput,
  type SaveIntakeOptionsResult,
} from "@/lib/intake-options";
import {
  CHECKIN_OPTIONAL_FIELDS,
  DEFAULT_REVIEW_DELAY_HOURS,
  safeExternalUrl,
} from "@/components/settings/checkin-meta";
import { HUB_CARDS } from "@/components/settings/hub-meta";
import {
  settingsError,
  settingsSuccess,
  type InviteResult,
  type SettingsFormState,
  type SettingsResult,
} from "@/components/settings/types";

/**
 * Settings mutations.
 *
 * Every action re-derives `shopId` (and the acting role) from the session —
 * never from the form — so a hand-rolled POST cannot retitle another tenant's
 * shop or promote itself to OWNER.
 *
 * ROLE RULES
 *   Shop / Workflow / Team          OWNER only
 *   Canned responses                OWNER + FRONT_DESK
 *   Messaging                       read-only, no action at all
 */

const MAX_LIST_ITEMS = 40;
const MAX_ITEM_LENGTH = 60;

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

/**
 * `requireRole` redirects, which is right for a page but wrong inside an action
 * the client is awaiting a result from — a redirect there surfaces as an opaque
 * failure. These return an error the caller can render instead.
 */
async function ownerOnly() {
  const session = await requireUser();
  if (session.role !== "OWNER") return { session, denied: "Only an owner can change this." };
  return { session, denied: null as string | null };
}

async function cannedManager() {
  const session = await requireUser();
  // The one rule for saved replies, shared with the repair screen (lib/saved-replies-access.ts).
  if (!canManageSavedReplies(session.role)) return { session, denied: SAVED_REPLIES_REFUSED };
  return { session, denied: null as string | null };
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function optional(formData: FormData, key: string, max = 200): string | null {
  const value = text(formData, key).slice(0, max);
  return value === "" ? null : value;
}

// ---------------------------------------------------------------------------
// Tab 1 — Shop
// ---------------------------------------------------------------------------

export async function updateShopAction(
  _state: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const { session, denied } = await ownerOnly();
  if (denied) return settingsError(denied);

  const name = text(formData, "name").slice(0, 120);
  if (name.length < 2) return settingsError("The shop needs a name.");

  const email = text(formData, "email");
  if (email && !z.email().safeParse(email).success) {
    return settingsError("That shop email address is not valid.");
  }

  // The input is a percentage the way a human writes it ("8.25"); the column is
  // basis points. Anything outside 0–100% is a typo, not a tax rate.
  // Checked as typed first: parseBps reads "abc" as 0% and "8.25abc" as 8.25%. Blank still means no tax.
  const taxProblem = percentProblem(text(formData, "taxRate"));
  if (taxProblem) return settingsError(taxProblem);
  const taxRateBps = parseBps(text(formData, "taxRate"));
  if (taxRateBps < 0 || taxRateBps > 10_000) {
    return settingsError("Enter a tax rate between 0 and 100%.");
  }

  // Labour defaults live in the settings JSON rather than in columns of their
  // own — they are shop preferences, not facts about a document. Merged in so a
  // future key stored beside them survives this save (see mergeSettings).
  // "abc" would otherwise be read as $0/hour and bill time at nothing. Blank stays allowed (no default rate);
  // a negative number gets the range message just below.
  if (priceProblem(text(formData, "labourRate"), { allowNegative: true })) {
    return settingsError("Enter the hourly labour rate as a number, like 75.00.");
  }
  const labourRateCents = parseCents(text(formData, "labourRate"));
  if (labourRateCents < 0 || labourRateCents > 100_000_000) {
    return settingsError("Enter an hourly labour rate of $0 or more.");
  }
  const roundingRaw = Number(text(formData, "labourRounding"));
  if (!Number.isFinite(roundingRaw) || roundingRaw < 1 || roundingRaw > 240) {
    return settingsError("Round labour to between 1 and 240 minutes.");
  }

  const shop = await db.shop.findUnique({
    where: { id: session.shopId },
    select: { settings: true },
  });
  if (!shop) return settingsError("Shop not found.");

  await db.shop.update({
    where: { id: session.shopId },
    data: {
      settings: mergeSettings(shop.settings, {
        defaultLabourRateCents: labourRateCents,
        labourRoundingMinutes: Math.round(roundingRaw),
      }),
      name,
      address1: optional(formData, "address1"),
      address2: optional(formData, "address2"),
      city: optional(formData, "city", 80),
      state: optional(formData, "state", 80),
      postalCode: optional(formData, "postalCode", 20),
      country: text(formData, "country").slice(0, 60) || "US",
      phone: optional(formData, "phone", 40),
      email: email || null,
      timezone: text(formData, "timezone").slice(0, 60) || "America/Edmonton",
      taxRateBps,
    },
  });

  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "settings.updated",
    entity: "settings",
    entityId: session.shopId,
    summary: "Shop details and billing defaults saved",
    meta: { section: "shop", taxRateBps },
  });

  // The shop block appears on every printed document and the app shell.
  revalidatePath("/", "layout");
  return settingsSuccess("Shop details saved.");
}

// ---------------------------------------------------------------------------
// Tab 2 — Workflow (Shop.settings JSON)
// ---------------------------------------------------------------------------

/**
 * Trim, drop blanks, de-duplicate case-insensitively, cap the size.
 * Order is the operator's — it is the order the pickers render in.
 */
function cleanList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    if (typeof raw !== "string") continue;
    const value = raw.trim().slice(0, MAX_ITEM_LENGTH);
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length >= MAX_LIST_ITEMS) break;
  }
  return out;
}

/**
 * Writes `patch` into `Shop.settings` WITHOUT discarding keys this screen does
 * not know about. `settings` is a shared Json blob — a future feature storing
 * its own key here must not be wiped by someone renaming a problem type.
 */
function mergeSettings(
  current: Prisma.JsonValue | null | undefined,
  patch: Record<string, unknown>,
): Prisma.InputJsonValue {
  const base =
    current && typeof current === "object" && !Array.isArray(current)
      ? { ...(current as Record<string, unknown>) }
      : {};
  return { ...base, ...patch } as Prisma.InputJsonValue;
}

export async function updateWorkflowAction(input: {
  problemTypes: string[];
  ticketStatuses: string[];
}): Promise<SettingsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const problemTypes = cleanList(input.problemTypes);
  let ticketStatuses = cleanList(input.ticketStatuses);

  if (problemTypes.length === 0) {
    return { ok: false, error: "Keep at least one problem type." };
  }
  if (ticketStatuses.length === 0) {
    return { ok: false, error: "Keep at least one repair step." };
  }

  // components/tickets/ticket-meta.ts treats RESOLVED_STATUS as the terminal
  // state — staleness, the resolved timestamp and the closed-ticket counts all
  // key off it. Losing it would quietly break those, so it is re-added rather
  // than refused. The UI blocks removing it too; this is the backstop.
  if (!ticketStatuses.some((s) => s.toLowerCase() === RESOLVED_STATUS.toLowerCase())) {
    ticketStatuses = [...ticketStatuses, RESOLVED_STATUS];
  }

  const shop = await db.shop.findUnique({
    where: { id: session.shopId },
    select: { settings: true },
  });
  if (!shop) return { ok: false, error: "Shop not found." };

  // A picture belongs to a problem by name: one whose problem just left the list goes with it.
  // Only touched when the shop has chosen pictures, so a shop that never did is left exactly as it was.
  const hasPictures = settingsHasKey(shop.settings, "problemPictures");
  await db.shop.update({
    where: { id: session.shopId },
    data: {
      settings: mergeSettings(shop.settings, {
        problemTypes,
        ticketStatuses,
        ...(hasPictures ? { problemPictures: problemPicturesFor(shop.settings, problemTypes) } : {}),
      }),
    },
  });

  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "settings.updated",
    entity: "settings",
    entityId: session.shopId,
    summary: "Problems and repair steps saved",
    meta: {
      section: "workflow",
      problemTypes: problemTypes.length,
      ticketStatuses: ticketStatuses.length,
    },
  });

  // Both lists feed the ticket pickers and the board columns.
  revalidatePath("/", "layout");
  return { ok: true };
}

function settingsHasKey(settings: Prisma.JsonValue | null | undefined, key: string): boolean {
  return Boolean(settings && typeof settings === "object" && !Array.isArray(settings) && key in settings);
}

/**
 * Only the shape of the request is checked here (zod); what is inside each list is checked, in
 * words, by lib/intake-options.ts, which the editor and the tests use too.
 */
const intakeOptionsInput = z.object({
  deviceKinds: z.array(z.unknown()).max(200).optional(),
  problemTypes: z.array(z.unknown()).max(200).optional(),
  problemPictures: z.record(z.string(), z.unknown()).optional(),
  reset: z.array(z.enum(["devices", "problems"])).max(2).optional(),
  addDevice: z.object({ label: z.string().max(200), image: z.string().max(80).optional() }).optional(),
  // Only the shape: which of these still make sense is decided against the saved list (cleanProblemRenames).
  renamed: z.array(z.unknown()).max(40).optional(),
});

/**
 * "Your devices and your problems": the boxes the New repair check-in shows. ONE action for every
 * change (add, rename, re-picture, hide, move, remove, reset, and the check-in's quick add), so a
 * list is always saved whole and in order.
 *
 * Stored in Shop.settings (deviceKinds, problemTypes, problemPictures) with mergeSettings, so the
 * rest of the blob survives and no migration is needed. Removing a problem or a device from a list
 * never touches a repair or a saved device: those keep their own text.
 *
 * A checklist finds its repairs by the problem's exact name (ChecklistTemplate.problemType, matched in
 * tickets/actions.ts when a repair is created). So a problem that is RENAMED (`renamed`, from the
 * editor) takes its checklists with it, in the same transaction as the list; a problem that is merely
 * removed leaves its checklists alone, so Undo (which saves the old list again) links them back.
 */
export async function saveIntakeOptionsAction(input: SaveIntakeOptionsInput): Promise<SaveIntakeOptionsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const parsed = intakeOptionsInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Those changes could not be read. Reload the page and try again." };
  const asked = parsed.data;
  if (!asked.deviceKinds && !asked.problemTypes && !asked.problemPictures && !asked.reset?.length && !asked.addDevice) {
    return { ok: false, error: "There is nothing to save." };
  }

  const shop = await db.shop.findUnique({
    where: { id: session.shopId },
    select: { settings: true },
  });
  if (!shop) return { ok: false, error: "Shop not found." };

  // What the lists were before this save, so a tap that only rearranges can join the last entry.
  const beforeProblems = readProblemTypes(shop.settings);
  const before = {
    kinds: deviceKindsFor(shop.settings),
    problems: beforeProblems,
    pictures: problemPicturesFor(shop.settings, beforeProblems),
  };

  // Work on a plain copy of the blob; a reset removes a key, which mergeSettings alone cannot do.
  const next: Record<string, unknown> =
    shop.settings && typeof shop.settings === "object" && !Array.isArray(shop.settings) ? { ...(shop.settings as Record<string, unknown>) } : {};
  if (asked.reset?.includes("devices")) delete next.deviceKinds;
  if (asked.reset?.includes("problems")) {
    delete next.problemTypes;
    delete next.problemPictures;
  }

  if (asked.deviceKinds) {
    const checked = checkDeviceKinds(asked.deviceKinds);
    if (!checked.ok) return checked;
    next.deviceKinds = checked.kinds;
  }

  if (asked.addDevice) {
    const label = asked.addDevice.label;
    const added = addDeviceKind(deviceKindsFor(next), { label, image: asked.addDevice.image ?? defaultPictureKey(label) });
    if (!added.ok) return added;
    next.deviceKinds = added.value;
  }

  let problems = readProblemTypes(next);
  if (asked.problemTypes) {
    const checked = checkProblemTypes(asked.problemTypes);
    if (!checked.ok) return checked;
    problems = checked.problems;
    next.problemTypes = problems;
  }

  // Pictures follow the list: the ones sent, else the ones stored, minus any problem no longer there.
  const pictures = cleanProblemPictures(asked.problemPictures ?? next.problemPictures, problems);
  if (Object.keys(pictures).length > 0) next.problemPictures = pictures;
  else delete next.problemPictures;

  const write = db.shop.update({
    where: { id: session.shopId },
    data: { settings: next as Prisma.InputJsonValue },
  });
  const moves = cleanProblemRenames(asked.renamed, problems);
  let checklistsMoved = 0;
  if (moves.length === 0) {
    await write;
  } else {
    // The list and the checklists change together or not at all. `shopId` is the session's, and a
    // retired checklist moves too, so that undoing its deletion finds it on the right problem.
    const done = await db.$transaction([
      write,
      ...moves.map(({ from, to }) =>
        db.checklistTemplate.updateMany({ where: { shopId: session.shopId, problemType: from }, data: { problemType: to } }),
      ),
    ]);
    checklistsMoved = (done.slice(1) as { count: number }[]).reduce((sum, result) => sum + result.count, 0);
  }

  const deviceKinds = deviceKindsFor(next);
  // Earlier / Later / Hide save on every tap. A tap that only rearranges joins the rearranging entry
  // this person started in the last few minutes instead of writing one of its own (lib/intake-options).
  const arrangement =
    asked.addDevice || asked.reset?.length || moves.length
      ? null
      : describeArrangement(before, { kinds: deviceKinds, problems, pictures });
  let joinsBurst = false;
  if (arrangement !== null) {
    try {
      const now = Date.now();
      const last = await db.auditLog.findFirst({
        where: {
          shopId: session.shopId,
          userId: session.userId,
          action: "settings.updated",
          entity: "settings",
          createdAt: { gte: new Date(now - AUDIT_BURST_MINUTES * 60_000) },
        },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, meta: true },
      });
      joinsBurst = joinsArrangeBurst(last, now);
    } catch {
      // Could not look: write the entry. A spare row beats a missing one.
      joinsBurst = false;
    }
  }
  if (!joinsBurst) {
    await audit({
      shopId: session.shopId,
      userId: session.userId,
      action: "settings.updated",
      entity: "settings",
      entityId: session.shopId,
      summary: asked.addDevice
        ? `Device “${asked.addDevice.label.trim().slice(0, 40)}” added to the check-in`
        : asked.reset?.length
          ? "Devices and problems put back to the standard list"
          : arrangement !== null
            ? `Check-in boxes rearranged: ${arrangement}`
            : "Devices and problems saved",
      meta: {
        section: "devices-and-problems",
        kind: arrangement !== null ? "arrange" : "change",
        ...(arrangement !== null ? { burstMinutes: AUDIT_BURST_MINUTES } : {}),
        devices: deviceKinds.length,
        hiddenDevices: deviceKinds.filter((kind) => kind.hidden).length,
        problems: problems.length,
        ...(asked.reset?.length ? { reset: asked.reset } : {}),
        ...(moves.length ? { renamedProblems: moves.length, checklistsMoved } : {}),
      },
    });
  }

  // The editor lives on Settings; the boxes are used on the New repair screen.
  revalidatePath("/settings");
  revalidatePath("/tickets/new");
  return { ok: true, deviceKinds, problemTypes: problems, problemPictures: pictures, ...(checklistsMoved > 0 ? { checklistsMoved } : {}) };
}

// ---------------------------------------------------------------------------
// Tab 3 — Canned responses
// ---------------------------------------------------------------------------

export async function saveCannedResponseAction(input: {
  id?: string | null;
  title: string;
  body: string;
}): Promise<SettingsResult> {
  const { session, denied } = await cannedManager();
  if (denied) return { ok: false, error: denied };

  const title = input.title.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 5000);
  // The words match the form's labels, Name and Message.
  if (!title) return { ok: false, error: "Give the saved reply a name." };
  if (!body) return { ok: false, error: "Write the message." };

  // One reply per name: staff pick them by name, and two "Ready for pickup"
  // entries in the picker cannot be told apart (QA hand-off 6). A double tap
  // on Save or on Undo would otherwise make the second one.
  const clash = await db.cannedResponse.findFirst({
    where: {
      shopId: session.shopId,
      title: { equals: title, mode: "insensitive" },
      ...(input.id ? { NOT: { id: input.id } } : {}),
    },
    select: { id: true },
  });
  if (clash) return { ok: false, error: `You already have a saved reply called “${title}”. Give this one another name.` };

  if (input.id) {
    // updateMany with the shop filter — a forged id from another tenant simply
    // matches nothing rather than editing their row.
    const updated = await db.cannedResponse.updateMany({
      where: { id: input.id, shopId: session.shopId },
      data: { title, body },
    });
    if (updated.count === 0) {
      return { ok: false, error: "That saved reply no longer exists." };
    }
  } else {
    await db.cannedResponse.create({
      data: { shopId: session.shopId, title, body },
    });
  }

  revalidatePath("/settings");
  return { ok: true };
}

export async function deleteCannedResponseAction(
  id: string,
): Promise<SettingsResult> {
  const { session, denied } = await cannedManager();
  if (denied) return { ok: false, error: denied };

  // Prisma treats `id: undefined` as "no filter" — without this guard a
  // malformed call would delete every canned response in the shop.
  if (typeof id !== "string" || !id) {
    return { ok: false, error: "That saved reply no longer exists." };
  }

  const deleted = await db.cannedResponse.deleteMany({
    where: { id, shopId: session.shopId },
  });
  if (deleted.count === 0) {
    return { ok: false, error: "That saved reply no longer exists." };
  }

  revalidatePath("/settings");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tab 4 — Team
// ---------------------------------------------------------------------------

const ROLES = ["OWNER", "TECH", "FRONT_DESK"] as const;
type RoleKey = (typeof ROLES)[number];

function asRole(value: unknown): RoleKey | null {
  return ROLES.includes(value as RoleKey) ? (value as RoleKey) : null;
}

/**
 * A shop with no active owner is a shop nobody can administer — no settings, no
 * team, no voiding an invoice. Every path that could produce one is refused.
 */
async function isLastActiveOwner(shopId: string, userId: string): Promise<boolean> {
  const others = await db.user.count({
    where: { shopId, role: "OWNER", active: true, id: { not: userId } },
  });
  return others === 0;
}

/**
 * Sends an invite. The owner never types, sees or stores a password.
 *
 * The account is created with a random hash nobody knows — literally unusable —
 * plus `mustChangePassword`, and a 72-hour set-your-password link goes out by
 * email. That is the whole point: a "temporary password" passed across a
 * counter is a password two people know, and it usually stays in place.
 *
 * When the email driver is "log" (development, or a deploy with no provider
 * configured) nothing is really delivered, so the link comes back to the owner
 * to hand over. With a real provider it stays in the email.
 */
export async function inviteUserAction(input: {
  name: string;
  email: string;
  role: string;
}): Promise<InviteResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const name = input.name.trim().slice(0, 120);
  if (name.length < 2) return { ok: false, error: "Enter the person's name." };

  const parsedEmail = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email())
    .safeParse(input.email);
  if (!parsedEmail.success) {
    return { ok: false, error: "Enter a valid email address." };
  }

  const role = asRole(input.role);
  if (!role) return { ok: false, error: "Pick a role." };

  // Email is globally unique — a person belongs to exactly one shop. Check
  // first for a friendly message, and still catch P2002 for the race.
  const existing = await db.user.findUnique({
    where: { email: parsedEmail.data },
    select: { id: true },
  });
  if (existing) {
    return { ok: false, error: "An account with that email already exists." };
  }

  let user: { id: string; name: string; email: string };
  try {
    user = await db.user.create({
      data: {
        shopId: session.shopId,
        email: parsedEmail.data,
        // 32 random bytes, hashed and immediately forgotten. Nothing can match
        // it, so the only way in is the emailed link.
        passwordHash: await hashPassword(crypto.randomBytes(32).toString("hex")),
        name,
        role,
        mustChangePassword: true,
        // Nothing they chose. It becomes true the moment they set one from the
        // invite link — and stays false if they accept with Google instead,
        // which is what stops them disconnecting it and locking themselves out.
        hasPassword: false,
      },
      select: { id: true, name: true, email: true },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return { ok: false, error: "An account with that email already exists." };
    }
    throw error;
  }

  const delivered = await deliverInvite(session.shopId, user);

  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "user.invited",
    entity: "user",
    entityId: user.id,
    summary: `Invited ${user.name} (${user.email}) as ${role}`,
    meta: { role, delivery: delivered.delivery },
  });

  revalidatePath("/settings");
  return { ok: true, inviteUrl: delivered.inviteUrl, delivery: delivered.delivery };
}

/**
 * Re-sends the set-your-password link, for someone who has never signed in.
 *
 * Refused once `lastLoginAt` is set: after that the person has a password of
 * their own, and an owner minting a fresh link for a working account is a
 * takeover, not an invite. They use "Forgot password?" like everyone else.
 */
export async function resendInviteAction(userId: string): Promise<InviteResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const user = await db.user.findFirst({
    where: { id: userId, shopId: session.shopId },
    select: { id: true, name: true, email: true, active: true, lastLoginAt: true },
  });
  if (!user) return { ok: false, error: "That user no longer exists." };
  if (!user.active) {
    return { ok: false, error: "Reactivate the account before resending an invite." };
  }
  if (user.lastLoginAt) {
    return {
      ok: false,
      error: "They've already signed in — ask them to use \u201cForgot password?\u201d.",
    };
  }

  // Back to square one: the old link stops working the moment a new one exists.
  await db.user.update({
    where: { id: user.id },
    data: { mustChangePassword: true },
  });

  const delivered = await deliverInvite(session.shopId, user);

  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "user.invited",
    entity: "user",
    entityId: user.id,
    summary: `Re-sent the invite for ${user.name} (${user.email})`,
    meta: { resend: true, delivery: delivered.delivery },
  });

  revalidatePath("/settings");
  return { ok: true, inviteUrl: delivered.inviteUrl, delivery: delivered.delivery };
}

/** Mints the 72-hour link and mails it. Shared by invite and resend. */
async function deliverInvite(
  shopId: string,
  user: { id: string; name: string; email: string },
): Promise<{ inviteUrl: string | null; delivery: string }> {
  const shop = await db.shop.findUnique({
    where: { id: shopId },
    select: { name: true },
  });

  const issued = await issueResetToken(user.id, INVITE_TTL_MS);
  const delivery = await sendInviteEmail({
    to: user.email,
    name: user.name,
    shopName: shop?.name ?? "Repairs helper",
    url: issued.url,
  });

  return {
    inviteUrl: emailDriverName() === "log" ? issued.url : null,
    delivery,
  };
}

/**
 * Clears a member's two-step verification — the "I lost my phone and my
 * recovery codes" button. OWNER only, and it is recorded, because it is the
 * one way to take a second factor off an account you do not control.
 */
export async function resetUserTotpAction(
  userId: string,
): Promise<SettingsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const user = await db.user.findFirst({
    where: { id: userId, shopId: session.shopId },
    select: { id: true, name: true, totpEnabledAt: true },
  });
  if (!user) return { ok: false, error: "That user no longer exists." };
  if (!user.totpEnabledAt) {
    return { ok: false, error: "They don't have two-step verification on." };
  }

  await db.user.update({
    where: { id: user.id },
    data: { totpSecret: null, totpEnabledAt: null, totpRecoveryCodes: [] },
  });

  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "user.2fa_reset",
    entity: "user",
    entityId: user.id,
    summary: `Reset two-step verification for ${user.name}`,
  });

  revalidatePath("/settings");
  return { ok: true };
}

export async function updateUserRoleAction(
  userId: string,
  role: string,
): Promise<SettingsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const nextRole = asRole(role);
  if (!nextRole) return { ok: false, error: "Pick a role." };

  const user = await db.user.findFirst({
    where: { id: userId, shopId: session.shopId },
    select: { id: true, role: true, active: true },
  });
  if (!user) return { ok: false, error: "That user no longer exists." };

  if (
    user.role === "OWNER" &&
    nextRole !== "OWNER" &&
    user.active &&
    (await isLastActiveOwner(session.shopId, user.id))
  ) {
    return {
      ok: false,
      error: "This is the shop's last active owner — promote someone else first.",
    };
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: { role: nextRole },
    select: { name: true },
  });

  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: "user.role_changed",
    entity: "user",
    entityId: user.id,
    summary: `${updated.name} is now ${nextRole}`,
    meta: { from: user.role, to: nextRole },
  });

  revalidatePath("/settings");
  return { ok: true };
}

/**
 * Users are deactivated, never deleted: their name is on tickets, payments and
 * time entries, and a shop's history should not develop holes because someone
 * left. `login()` already refuses an inactive account.
 */
export async function setUserActiveAction(
  userId: string,
  active: boolean,
): Promise<SettingsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  if (userId === session.userId && !active) {
    return { ok: false, error: "You can't deactivate your own account." };
  }

  const user = await db.user.findFirst({
    where: { id: userId, shopId: session.shopId },
    select: { id: true, role: true },
  });
  if (!user) return { ok: false, error: "That user no longer exists." };

  if (
    !active &&
    user.role === "OWNER" &&
    (await isLastActiveOwner(session.shopId, user.id))
  ) {
    return {
      ok: false,
      error: "This is the shop's last active owner — promote someone else first.",
    };
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: { active },
    select: { name: true },
  });

  await audit({
    shopId: session.shopId,
    userId: session.userId,
    action: active ? "user.reactivated" : "user.deactivated",
    entity: "user",
    entityId: user.id,
    summary: `${updated.name} was ${active ? "reactivated" : "deactivated"}`,
  });

  revalidatePath("/settings");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tab 8 — Check-in & reviews
// ---------------------------------------------------------------------------

/**
 * The public check-in form's configuration.
 *
 * OWNER only: switching this on publishes a page at /checkin/<slug> that
 * anybody on the internet can post to, which is the shop owner's decision to
 * make and nobody else's. Both writes go through `mergeSettings`, so turning
 * check-in on cannot clobber the problem types stored beside it.
 */
export async function updateCheckinAction(input: {
  enabled: boolean;
  terms: string;
  fields: Record<string, boolean>;
}): Promise<SettingsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const terms = input.terms.trim().slice(0, 5000);
  if (input.enabled && terms.length < 10) {
    return {
      ok: false,
      error: "Write the terms customers are agreeing to before switching this on.",
    };
  }

  // Only the known field keys are stored — an unexpected key in the blob would
  // be read back as an option that the form has no idea how to render.
  const fields: Record<string, boolean> = {};
  for (const key of CHECKIN_OPTIONAL_FIELDS) {
    fields[key] = input.fields[key] === true;
  }

  const shop = await db.shop.findUnique({
    where: { id: session.shopId },
    select: { settings: true },
  });
  if (!shop) return { ok: false, error: "Shop not found." };

  await db.shop.update({
    where: { id: session.shopId },
    data: {
      settings: mergeSettings(shop.settings, {
        checkin: { enabled: input.enabled, terms, fields },
      }),
    },
  });

  revalidatePath("/settings");
  // The public page reads these on every request, but it is `force-dynamic`
  // rather than cached — this only refreshes the settings screen itself.
  return { ok: true };
}

/**
 * The post-pickup review request.
 *
 * The link is validated as an http(s) URL here rather than at send time: a
 * `javascript:` "review link" saved now would otherwise be mailed out under the
 * shop's name later. lib/jobs/reviews.ts re-checks it anyway.
 */
export async function updateReviewsAction(input: {
  enabled: boolean;
  url: string;
  delayHours: number;
  template: string;
}): Promise<SettingsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const url = input.url.trim().slice(0, 500);
  if (input.enabled && !safeExternalUrl(url)) {
    return {
      ok: false,
      error: "Paste the full review link, starting with https://",
    };
  }

  const template = input.template.trim().slice(0, 1000);
  if (input.enabled && !template.includes("{link}")) {
    return {
      ok: false,
      error: "Keep {link} in the message — without it there's nowhere to review.",
    };
  }

  const delayHours = Number.isFinite(input.delayHours)
    ? Math.max(0, Math.min(Math.round(input.delayHours), 24 * 30))
    : DEFAULT_REVIEW_DELAY_HOURS;

  const shop = await db.shop.findUnique({
    where: { id: session.shopId },
    select: { settings: true },
  });
  if (!shop) return { ok: false, error: "Shop not found." };

  await db.shop.update({
    where: { id: session.shopId },
    data: {
      settings: mergeSettings(shop.settings, {
        reviews: { enabled: input.enabled, url, delayHours, template },
      }),
    },
  });

  revalidatePath("/settings");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Connect — the public shop hub
// ---------------------------------------------------------------------------

/**
 * The one-link page at /s/<slug>.
 *
 * OWNER only, for the same reason check-in is: switching this on publishes a
 * page anybody on the internet can reach, and two of its cards will email a
 * customer a link into their own portal. That is the owner's call.
 *
 * Written through `mergeSettings` like every other block in the JSON column, so
 * saving the hub cannot clobber the check-in terms or the problem types sitting
 * beside it. Only the known card keys are stored — an unexpected key would read
 * back as an option no screen knows how to render.
 */
export async function updatePublicHubAction(input: {
  enabled: boolean;
  indexable: boolean;
  cards: Record<string, boolean>;
  hours: string;
}): Promise<SettingsResult> {
  const { session, denied } = await ownerOnly();
  if (denied) return { ok: false, error: denied };

  const cards: Record<string, boolean> = {};
  for (const key of HUB_CARDS) cards[key] = input.cards[key] === true;

  const shop = await db.shop.findUnique({
    where: { id: session.shopId },
    select: { settings: true },
  });
  if (!shop) return { ok: false, error: "Shop not found." };

  await db.shop.update({
    where: { id: session.shopId },
    data: {
      settings: mergeSettings(shop.settings, {
        publicHub: {
          enabled: input.enabled,
          indexable: input.indexable,
          cards,
          hours: input.hours.trim().slice(0, 600),
        },
      }),
    },
  });

  revalidatePath("/settings");
  // The public page is `force-dynamic` and re-reads settings on every request,
  // so there is nothing of its own to revalidate.
  return { ok: true };
}
