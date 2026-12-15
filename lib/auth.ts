import { cache } from "react";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { sendWelcomeEmail } from "@/lib/password-reset";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { clearPushDevice } from "@/lib/push/device";
import { setPending2faCookie } from "@/lib/pending-2fa";
import { clearRateLimit, rateLimit, retryAfterLabel } from "@/lib/rate-limit";
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
  type SessionRole,
  type SessionUser,
} from "@/lib/session";

export type { SessionRole, SessionUser };

const BCRYPT_ROUNDS = 10;

/**
 * Login throttle: ten tries per email per quarter hour.
 *
 * Keyed on the email rather than the IP because a shop is one NAT'd office —
 * limiting the address would lock out the front desk when a technician
 * fat-fingers their own password.
 */
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

/** Issues the `rf_session` cookie. Server Action / Route Handler only. */
export async function createSession(user: {
  id: string;
  shopId: string;
  role: SessionRole;
  name: string;
  email: string;
  passwordChangedAt?: Date | null;
}): Promise<void> {
  await setSessionCookie(sessionFor(user));
}

/**
 * `User.passwordChangedAt` as the epoch seconds the session carries as `pv`.
 * Zero when the password has never been changed, which is what a fresh signup
 * and every pre-Wave-8 row look like.
 */
export function passwordVersion(passwordChangedAt: Date | null | undefined): number {
  return passwordChangedAt ? Math.floor(passwordChangedAt.getTime() / 1000) : 0;
}

/** The session payload for a user row. One place, so `pv` is never forgotten. */
export function sessionFor(user: {
  id: string;
  shopId: string;
  role: SessionRole;
  name: string;
  email: string;
  passwordChangedAt?: Date | null;
}): SessionUser {
  return {
    userId: user.id,
    shopId: user.shopId,
    role: user.role,
    name: user.name,
    email: user.email,
    pv: passwordVersion(user.passwordChangedAt),
  };
}

/**
 * The last step of every successful sign-in, whether it needed a second factor
 * or not: issue the cookie, stamp `lastLoginAt`, and record it in the audit log.
 *
 * Kept in one function so the plain path and the 2FA path can never disagree
 * about what "signed in" means.
 */
export async function completeSignIn(user: {
  id: string;
  shopId: string;
  role: SessionRole;
  name: string;
  email: string;
  passwordChangedAt?: Date | null;
}, options: { via?: "password" | "totp" | "recovery_code" | "google" | "email_code" } = {}): Promise<SessionUser> {
  const session = sessionFor(user);
  await setSessionCookie(session);

  // A failed stamp must not cost the user their sign-in.
  await db.user
    .update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    .catch(() => undefined);

  await audit({
    shopId: user.shopId,
    userId: user.id,
    action: "user.login",
    entity: "user",
    entityId: user.id,
    summary: `${user.name} signed in`,
    meta: { via: options.via ?? "password" },
  });

  return session;
}

/** Clears the `rf_session` cookie. Server Action / Route Handler only. */
export async function destroySession(): Promise<void> {
  await clearSessionCookie();
}

/**
 * Sign-out, with the audit row. Every "Sign out" affordance goes through this
 * so the trail does not depend on which one the operator happened to click.
 */
export async function signOutCurrentUser(): Promise<void> {
  const session = await readSessionCookie();
  if (session) {
    await clearPushDevice(session.shopId, session.userId);
    await audit({
      shopId: session.shopId,
      userId: session.userId,
      action: "user.logout",
      entity: "user",
      entityId: session.userId,
      summary: `${session.name} signed out`,
    });
  }
  await clearSessionCookie();
}

/**
 * Returns the current session, or null when signed out.
 * Safe to call anywhere on the server (layouts, pages, actions).
 */
export async function getSession(): Promise<SessionUser | null> {
  const session = await readSessionCookie();
  if (!session) return null;
  // Routes that use this nullable guard (file downloads, uploads, receipts)
  // get requireUser's checks without its redirects: a deactivated, deleted or
  // password-changed account is signed out here too, not in seven days, and
  // the role is the account's current one rather than the cookie's.
  const account = await liveAccount(session.userId, session.shopId);
  if (!account?.active || (session.pv ?? 0) < passwordVersion(account.passwordChangedAt)) return null;
  if (session.pinv && (session.pinv !== account.pinVersion || !account.pinHash ||
      account.totpEnabledAt || account.mustChangePassword)) return null;
  return { ...session, role: account.role as SessionRole, email: account.email };
}

/**
 * The account behind a session, as the database has it right now. React
 * `cache` makes it one primary-key read per request however many times
 * `requireUser` runs in it (layout, page, every component that asks).
 */
const liveAccount = cache(async (userId: string, shopId: string) =>
  db.user.findFirst({
    where: { id: userId, shopId },
    select: { active: true, role: true, email: true, passwordChangedAt: true, pinVersion: true, pinHash: true, totpEnabledAt: true, mustChangePassword: true },
  }),
);

/**
 * Returns the current session, redirecting to /login when signed out.
 * This is the guard every authenticated page, action and route calls.
 *
 * The cookie is a seven-day JWT, and it is NOT believed on its own: the account
 * is re-read (once per request) so that
 *   - a deactivated person is out on their next click, not in a week,
 *   - a changed password signs out every other device,
 *   - a demotion (OWNER → TECH) takes effect at once — the role returned is
 *     the database's, not the one baked into the cookie at login.
 * Server actions and route handlers never pass through the (app) layout, so
 * doing this only there (as it used to be) left every mutation trusting the
 * cookie for its full life.
 */
export async function requireUser(): Promise<SessionUser> {
  const session = await readSessionCookie();
  if (!session) redirect("/login");

  const account = await liveAccount(session.userId, session.shopId);
  if (!account) redirect("/session-expired?reason=gone");
  if (!account.active) redirect("/session-expired?reason=inactive");
  if (session.pinv && (session.pinv !== account.pinVersion || !account.pinHash || account.totpEnabledAt || account.mustChangePassword)) redirect("/session-expired?reason=password");
  if ((session.pv ?? 0) < passwordVersion(account.passwordChangedAt)) {
    redirect("/session-expired?reason=password");
  }
  return { ...session, role: account.role as SessionRole, email: account.email };
}

/** Role guard. Sends a person whose role is not permitted straight to Home (/counter), not via the marketing page. */
export async function requireRole(
  ...roles: SessionRole[]
): Promise<SessionUser> {
  const session = await requireUser();
  if (!roles.includes(session.role)) redirect("/counter");
  return session;
}

// ---------------------------------------------------------------------------
// Passwords
// ---------------------------------------------------------------------------

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * A bcrypt hash of 32 random bytes, immediately forgotten.
 *
 * `User.passwordHash` is a required column and stays that way: every code path
 * in the app reads it without a null check, and making it optional to please
 * one sign-in method would put a `?.` in front of the thing that decides who
 * gets in. So an account with no password of its own gets a hash nothing can
 * match — the bargain the invite flow already makes — and `hasPassword` is the
 * flag that says so out loud.
 */
export async function unusablePasswordHash(): Promise<string> {
  // Web Crypto rather than node:crypto: this module is reachable from
  // lib/jobs, which Next compiles for the Edge runtime as well as Node, and a
  // `node:` import there is a build error for 32 bytes either one can make.
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return hashPassword(
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(""),
  );
}

// ---------------------------------------------------------------------------
// Login / signup
// ---------------------------------------------------------------------------

export type AuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; error: string };

/** Trims + lowercases, then validates. Emails are stored lowercase. */
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z.object({
  shopName: z.string().trim().min(2, "Shop name is required"),
  // Asked in setup afterwards (Shop step), so sign-up is shop, email, password.
  name: z.string().trim().max(120).optional().default(""),
  email: emailField,
  password: z.string().min(8, "Password must be at least 8 characters"),
});

/**
 * What a sign-in attempt can end as.
 *
 * `"2fa"` is the interesting one: the password was right, but the account has an
 * authenticator on it, so NO session was issued. A five-minute pending cookie
 * was set instead and the caller must send the person to /login/verify.
 */
export type LoginOutcome =
  | { status: "ok"; user: SessionUser }
  | { status: "2fa" }
  | { status: "error"; error: string }
  /** Right password, but the shop is scheduled for deletion and this login was switched off by it. */
  | { status: "shop-deletion-pending"; error: string };

export const SHOP_DELETION_PENDING_MESSAGE =
  "This shop is scheduled for deletion, so sign-in is switched off. An owner can still keep the shop.";

/**
 * Verifies credentials and, when nothing else is required, issues the session.
 *
 * Returns one generic error for unknown-email / bad-password / disabled-account
 * so the response cannot be used to enumerate accounts. Attempts are throttled
 * per email; hitting the ceiling is the one thing that lands in the audit log,
 * because a single mistyped password is noise and fifteen of them are not.
 */
export async function login(
  email: string,
  password: string
): Promise<LoginOutcome> {
  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return {
      status: "error",
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const throttleKey = `login:${parsed.data.email}`;
  const throttle = rateLimit(throttleKey, LOGIN_LIMIT, LOGIN_WINDOW_MS);

  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
  });

  if (!throttle.allowed) {
    // Recorded once, on the attempt that crosses the line — not on every
    // attempt after it, or a bot would write the audit log for us.
    if (throttle.count === LOGIN_LIMIT + 1 && user) {
      await audit({
        shopId: user.shopId,
        userId: user.id,
        action: "user.login_locked",
        entity: "user",
        entityId: user.id,
        summary: `Too many failed sign-in attempts for ${user.email}`,
        meta: { attempts: throttle.count, windowMinutes: LOGIN_WINDOW_MS / 60_000 },
      });
    }
    return {
      status: "error",
      error: `Too many sign-in attempts. Try again ${retryAfterLabel(throttle.retryAfterMs)}.`,
    };
  }

  // Compare against a dummy hash when the user is missing so the timing of a
  // bad email matches the timing of a bad password.
  const hash =
    user?.passwordHash ??
    "$2b$10$0000000000000000000000000000000000000000000000000000";
  const valid = await verifyPassword(parsed.data.password, hash);

  if (user && valid && !user.active) {
    // Only after the password proved who this is: say why, instead of
    // "incorrect password", when the shop's pending deletion switched it off.
    const shop = await db.shop.findUnique({
      where: { id: user.shopId },
      select: { deletionRequestedAt: true, deletionSuspendedUserIds: true },
    });
    if (shop?.deletionRequestedAt && shop.deletionSuspendedUserIds.includes(user.id)) {
      return { status: "shop-deletion-pending", error: SHOP_DELETION_PENDING_MESSAGE };
    }
  }

  if (!user || !valid || !user.active) {
    return { status: "error", error: "Incorrect email or password." };
  }

  // The password was right, so this browser is not the one being brute-forced.
  clearRateLimit(throttleKey);

  // Second factor outstanding: no session yet, just a short-lived marker.
  if (user.totpEnabledAt) {
    await setPending2faCookie(user.id);
    return { status: "2fa" };
  }

  return { status: "ok", user: await completeSignIn(user) };
}

/**
 * Creates a brand new tenant: Shop + a "Main" Location + an OWNER user,
 * then signs that owner in. All three rows are written in one transaction so a
 * half-created shop can never exist.
 */
/**
 * A starting name for the owner when sign-up did not ask: "alex.rivera@…"
 * becomes "Alex Rivera". The Shop step of setup shows it to be corrected.
 */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const words = local.replace(/[0-9]+/g, " ").split(/[._+-]+|\s+/).filter(Boolean);
  const name = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ").trim();
  return name.length >= 2 ? name.slice(0, 120) : "Shop owner";
}

export async function signup(input: {
  shopName: string;
  name?: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const email = parsed.data.email;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false, error: "An account with that email already exists." };
  }

  const user = await createShopWithOwner({
    shopName: parsed.data.shopName,
    name: parsed.data.name.length >= 2 ? parsed.data.name : nameFromEmail(email),
    email,
    passwordHash: await hashPassword(parsed.data.password),
  });

  const session = sessionFor(user);
  await setSessionCookie(session);
  return { ok: true, user: session };
}

/**
 * Creates a brand new tenant: Shop + a "Main" Location + an OWNER user, in one
 * transaction so a half-created shop can never exist.
 *
 * Extracted from `signup()` because "Sign up with Google" has to produce
 * exactly the same three rows (see lib/google/account.ts). Two copies of the
 * transaction that brings a tenant into existence is precisely the code that
 * drifts, and the half that drifts is the one nobody is looking at.
 *
 * The caller supplies the password hash: a form signup passes the chosen
 * password, a Google signup passes `unusablePasswordHash()`.
 */
export async function createShopWithOwner(input: {
  shopName: string;
  name: string;
  email: string;
  passwordHash: string;
  /** Set when the owner arrived through Google, so the link exists from row one. */
  google?: {
    sub: string;
    email: string;
    avatarUrl: string | null;
  };
}): Promise<{
  id: string;
  shopId: string;
  role: SessionRole;
  name: string;
  email: string;
  passwordChangedAt: Date | null;
}> {
  const slug = await uniqueShopSlug(input.shopName);

  const created = await db.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: input.shopName,
        slug,
        email: input.email,
      },
    });

    await tx.location.create({
      data: { shopId: shop.id, name: "Main", isDefault: true },
    });

    return tx.user.create({
      data: {
        shopId: shop.id,
        email: input.email,
        passwordHash: input.passwordHash,
        name: input.name,
        role: "OWNER",
        ...(input.google
          ? {
              googleSub: input.google.sub,
              googleEmail: input.google.email,
              googleLinkedAt: new Date(),
              avatarUrl: input.google.avatarUrl,
              // No password was ever chosen, so "Disconnect Google" has to
              // refuse until one is — see lib/google/account.ts.
              hasPassword: false,
            }
          : {}),
      },
      select: {
        id: true,
        shopId: true,
        role: true,
        name: true,
        email: true,
        passwordChangedAt: true,
      },
    });
  });
  const welcomeStatus = await sendWelcomeEmail({ to: created.email, name: created.name }).catch(() => "failed: unexpected delivery error");
  if (welcomeStatus.startsWith("failed:")) console.error("[welcome] Delivery failed; shop was created successfully.");
  return created;
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "shop"
  );
}

async function uniqueShopSlug(name: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  for (let i = 2; i < 100; i++) {
    const taken = await db.shop.findUnique({ where: { slug: candidate } });
    if (!taken) return candidate;
    candidate = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}
