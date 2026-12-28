import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { runDueCampaignSends, syncCampaignSends } from "@/app/(app)/marketing/engine";
import { runDueAppointmentRemindersForShop } from "./appointments";
import {
  purgeExpiredPortalTokens,
  purgeExpiredScanSessions,
} from "./housekeeping";
import { runIntegrationSyncForShop } from "./integrations";
import { runDueRecurringInvoicesForShop } from "./recurring";
import { runSlaChecksForShop } from "./sla";
import { runStaffPushForShop } from "./push";
import { runDueWebhookDeliveries } from "./webhooks";
import { runDueReviewRequestsForShop } from "./reviews";
import { runDueShopDeletions } from "@/lib/account-deletion/purge";
import {
  emptySummary,
  summaryLine,
  type AutomationSettings,
  type JobSource,
  type JobsSummary,
} from "./types";

export type { JobSource, JobsSummary, AutomationSettings };
export { summaryLine };

/**
 * The automation runner: the one place that decides what runs unattended.
 *
 * Eight jobs, per shop, in this order:
 *
 *   1. recurring invoices  stamp a DRAFT invoice out of every schedule whose
 *                          date has arrived, then — only where the schedule
 *                          says so — email it and charge the card on file
 *                          (lib/jobs/recurring.ts)
 *   2. campaigns           sync the queue, then send what is due
 *                          (app/(app)/marketing/engine.ts, called directly —
 *                          those are plain functions taking a shopId)
 *   3. accounting          push customers, items, invoices and payments to
 *                          QuickBooks / Xero (lib/jobs/integrations.ts) —
 *                          after recurring, so an invoice stamped this pass
 *                          reaches the books in the same pass
 *   4. SLA                 stamp every open ticket that has run past its due
 *                          date and alert whoever owns it (lib/jobs/sla.ts)
 *   5. webhooks            POST every queued delivery that is due, with
 *                          signature and backoff (lib/jobs/webhooks.ts)
 *   6. reminders           "you're booked in tomorrow" for appointments inside
 *                          the next 24h (lib/jobs/appointments.ts)
 *   7. reviews             the post-pickup review ask, once the shop's delay
 *                          has elapsed (lib/jobs/reviews.ts)
 *   8. housekeeping        drop portal tokens expired for over a week, and
 *                          phone-scanner pairings dead for over a day
 *
 * Plus one job across shops, before the per-shop loop:
 *
 *   shop deletions         hard-delete every shop whose deletion grace period
 *                          is over (lib/account-deletion/purge.ts). Shops that
 *                          are pending deletion are suspended, so the per-shop
 *                          jobs above skip them: no invoices, campaigns,
 *                          reminders or webhooks go out for a shop on its way
 *                          out.
 *
 * Order matters only between 2a and 2b: syncing first means an event that
 * qualified since the last pass can go out in the same pass rather than
 * waiting fifteen more minutes.
 *
 * THREE CALLERS, ONE FUNCTION. instrumentation.ts (a timer), the cron route
 * handler (an external pinger), and the "Run all jobs now" button all land
 * here. `source` is recorded so the audit trail can tell them apart.
 *
 * ---------------------------------------------------------------------------
 * WHERE THE HISTORY LIVES — a deliberate split
 * ---------------------------------------------------------------------------
 *   Ring buffer (in memory, below)   the last 20 summaries, full detail,
 *                                    process-local, lost on restart.
 *   Shop.settings.automation (Json)  the LAST run only, per shop, survives a
 *                                    restart and a redeploy.
 *
 * Neither alone is enough: the buffer would vanish on every deploy, and twenty
 * summaries per shop in a Json column is a log file living in the wrong place.
 * The settings tab reads both and prefers the buffer when it has something,
 * because the buffer is the only one that can show a *sequence*.
 * ---------------------------------------------------------------------------
 */

/** How many summaries the in-memory ring buffer keeps. */
export const RING_SIZE = 20;

/**
 * A run whose DB stamp is younger than this is assumed to still be going, and
 * a second run declines to start. See the guard's limits in `recentlyStarted`.
 */
const STALE_RUN_MS = 2 * 60 * 1000;

/**
 * State that must survive a dev-server hot reload, kept on globalThis for the
 * same reason lib/db.ts keeps the Prisma client there: a module re-evaluation
 * would otherwise hand out a second mutex and let two runs overlap.
 */
const globalForJobs = globalThis as unknown as {
  rfJobsRunning?: Promise<JobsSummary> | null;
  rfJobsRing?: JobsSummary[];
};

globalForJobs.rfJobsRing ??= [];

/** The last `RING_SIZE` summaries, newest first. */
export function recentRuns(): JobsSummary[] {
  return [...(globalForJobs.rfJobsRing ?? [])];
}

/** True while a run is in flight in THIS process. */
export function isRunning(): boolean {
  return Boolean(globalForJobs.rfJobsRunning);
}

function remember(summary: JobsSummary): void {
  const ring = (globalForJobs.rfJobsRing ??= []);
  ring.unshift(summary);
  if (ring.length > RING_SIZE) ring.length = RING_SIZE;
}

// ---------------------------------------------------------------------------
// Settings persistence
// ---------------------------------------------------------------------------

/**
 * Reads `Shop.settings.automation`, tolerating every shape the column can
 * legally hold (null, a scalar, an array, an object without the key).
 */
export function readAutomation(
  settings: Prisma.JsonValue | null | undefined,
): AutomationSettings {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return {};
  }
  const value = (settings as Record<string, unknown>).automation;
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as AutomationSettings;
}

/**
 * Merges a patch into `settings.automation` WITHOUT discarding anything else.
 *
 * `settings` is a blob shared with the Workflow tab (problemTypes,
 * ticketStatuses) and with whatever a future feature parks there. Two levels
 * are therefore preserved: the top-level keys this job knows nothing about,
 * and the automation keys within it that this particular write is not setting.
 *
 * A read-modify-write on a Json column is not atomic. Two runs stamping the
 * same shop in the same millisecond could lose one of the two stamps — which
 * is why the mutex and the soft guard exist above, and why nothing anyone
 * relies on is stored here beyond the last run's report card.
 */
function mergeAutomation(
  current: Prisma.JsonValue | null | undefined,
  patch: AutomationSettings,
): Prisma.InputJsonValue {
  const base =
    current && typeof current === "object" && !Array.isArray(current)
      ? { ...(current as Record<string, unknown>) }
      : {};

  return {
    ...base,
    automation: { ...readAutomation(current), ...patch },
  } as Prisma.InputJsonValue;
}

/**
 * Re-reads the shop's settings immediately before writing.
 *
 * The copy loaded at the top of the run is already seconds stale by the time a
 * shop finishes — an operator renaming a problem type mid-run would have their
 * change overwritten by a merge against the older blob. Re-reading shrinks
 * that window to the width of a single statement.
 */
async function stampAutomation(
  shopId: string,
  patch: AutomationSettings,
): Promise<void> {
  const shop = await db.shop.findUnique({
    where: { id: shopId },
    select: { settings: true },
  });
  if (!shop) return;

  await db.shop.update({
    where: { id: shopId },
    data: { settings: mergeAutomation(shop.settings, patch) },
  });
}

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

/**
 * Best-effort cross-process guard.
 *
 * True when some shop was stamped as started less than two minutes ago and has
 * no finish stamp at or after that start — i.e. a run looks live somewhere.
 *
 * LIMITS, stated plainly. This is not a lock:
 *
 *   - It is a read followed by a write, so two processes checking at the same
 *     instant both see "clear" and both proceed. The real protection against
 *     double-sending is downstream: the campaign engine claims each row with
 *     an atomic compare-and-set, and each invoice moves `nextRunAt` inside its
 *     own transaction. This guard only spares the database pointless work.
 *   - A process killed mid-run leaves a start with no finish. Rather than
 *     wedging automation forever, the stamp simply ages out after two minutes
 *     and the next pass proceeds.
 *   - Consequently a genuine run lasting over two minutes is no longer
 *     protected by it. That is the deliberate trade: a stuck lock is worse
 *     than an overlapping run the downstream claims already handle.
 */
function recentlyStarted(
  shops: { settings: Prisma.JsonValue | null }[],
  now: number,
): boolean {
  return shops.some((shop) => {
    const automation = readAutomation(shop.settings);
    if (!automation.lastStartedAt) return false;

    const started = Date.parse(automation.lastStartedAt);
    if (Number.isNaN(started)) return false;
    if (now - started >= STALE_RUN_MS) return false;

    const finished = automation.lastFinishedAt
      ? Date.parse(automation.lastFinishedAt)
      : NaN;
    // Finished at or after it started -> that run is over, nothing is live.
    return Number.isNaN(finished) || finished < started;
  });
}

// ---------------------------------------------------------------------------
// The runner
// ---------------------------------------------------------------------------

/**
 * Runs every job for every shop and returns what happened.
 *
 * NEVER THROWS. Callers include a timer with nowhere to report an error and a
 * route handler that must answer with JSON either way, so a failure is always
 * a summary with `errors` filled in rather than a rejected promise.
 *
 * Each shop is wrapped individually: one tenant's broken schedule cannot stop
 * the next tenant's billing.
 */
export async function runAllJobs(source: JobSource): Promise<JobsSummary> {
  // In-process mutex. A second caller does not queue behind the first — it is
  // told the run was skipped, which is honest: an interval tick that arrives
  // mid-run has nothing to add, and the caller gets its own summary rather
  // than a report of somebody else's work.
  if (globalForJobs.rfJobsRunning) {
    return { ...emptySummary(source), skipped: "in-process" };
  }

  const run = execute(source);
  globalForJobs.rfJobsRunning = run;
  try {
    return await run;
  } finally {
    globalForJobs.rfJobsRunning = null;
  }
}

async function execute(source: JobSource): Promise<JobsSummary> {
  const startedAtMs = Date.now();
  const summary = emptySummary(source);
  summary.startedAt = new Date(startedAtMs).toISOString();

  try {
    const shops = await db.shop.findMany({
      // A shop scheduled for deletion is suspended: nothing runs for it.
      where: { deletionRequestedAt: null },
      select: { id: true, name: true, settings: true },
      orderBy: { createdAt: "asc" },
    });

    if (recentlyStarted(shops, startedAtMs)) {
      const skipped: JobsSummary = {
        ...summary,
        ms: Date.now() - startedAtMs,
        skipped: "recent-run",
      };
      remember(skipped);
      return skipped;
    }

    summary.shops = shops.length;

    try {
      const deletions = await runDueShopDeletions();
      summary.deletions = { purged: deletions.purged, failed: deletions.failed };
      for (const error of deletions.errors) summary.errors.push(`shop deletions: ${error}`);
    } catch (error) {
      summary.errors.push(`shop deletions: ${message(error)}`);
    }

    for (const shop of shops) {
      const startedIso = new Date().toISOString();

      // Stamp the start BEFORE the work, so the guard above has something to
      // see while this run is in flight.
      try {
        await stampAutomation(shop.id, {
          lastStartedAt: startedIso,
          lastSource: source,
        });
      } catch {
        // A settings write failing must not cancel the shop's actual billing.
      }

      // This shop's own slice. It is what the shop's Settings show, so it must
      // hold nothing about any other tenant: the whole-run summary carries
      // other shops' names and error text, and every owner could read it.
      const shopSummary = { ...emptySummary(source), startedAt: startedIso, shops: 1 };
      const shopStartedMs = Date.now();
      try {
        await runShop(shop.id, shopSummary);
      } catch (error) {
        shopSummary.errors.push(message(error));
      }
      addSummary(summary, shopSummary, shop.name);

      try {
        const finishedIso = new Date().toISOString();
        await stampAutomation(shop.id, {
          lastStartedAt: startedIso,
          lastFinishedAt: finishedIso,
          lastRunAt: finishedIso,
          ...(source === "manual" ? {} : { lastAutoRunAt: finishedIso }),
          lastSource: source,
          lastSummary: { ...shopSummary, ms: Date.now() - shopStartedMs },
        });
      } catch (error) {
        summary.errors.push(`${shop.name}: could not record run (${message(error)})`);
      }
    }
  } catch (error) {
    // The shop list itself failed — the database is down or misconfigured.
    summary.errors.push(`automation: ${message(error)}`);
  }

  summary.ms = Date.now() - startedAtMs;
  remember(summary);
  return summary;
}

/**
 * "Run now" in a shop's Settings: every job for THAT shop only, recorded on
 * that shop. An owner of one tenant used to run (and read the summary of)
 * every tenant's jobs. Platform-wide work (shop deletions) stays with the
 * timer and the cron route.
 */
export async function runShopJobs(shopId: string, source: JobSource): Promise<JobsSummary> {
  const startedAtMs = Date.now();
  const summary: JobsSummary = { ...emptySummary(source), startedAt: new Date(startedAtMs).toISOString(), shops: 1 };

  const shop = await db.shop.findFirst({
    where: { id: shopId, deletionRequestedAt: null },
    select: { id: true, settings: true },
  });
  if (!shop) return { ...summary, skipped: "recent-run" };
  // A double press, or the timer already on this shop: the downstream claims
  // would hold, but there is nothing to add.
  if (recentlyStarted([shop], startedAtMs)) return { ...summary, skipped: "recent-run" };

  try {
    await stampAutomation(shop.id, { lastStartedAt: summary.startedAt, lastSource: source });
  } catch {
    // As in the full run: a settings write failing must not cancel the work.
  }
  try {
    await runShop(shop.id, summary);
  } catch (error) {
    summary.errors.push(message(error));
  }
  summary.ms = Date.now() - startedAtMs;
  try {
    const finishedIso = new Date().toISOString();
    await stampAutomation(shop.id, {
      lastStartedAt: summary.startedAt,
      lastFinishedAt: finishedIso,
      lastRunAt: finishedIso,
      lastSource: source,
      lastSummary: summary,
    });
  } catch (error) {
    summary.errors.push(`could not record run (${message(error)})`);
  }
  return summary;
}

/** Adds one shop's slice into the whole-run summary, its errors named for the shop. */
function addSummary(total: JobsSummary, part: JobsSummary, shopName: string): void {
  total.recurring.created += part.recurring.created;
  total.charges.attempted += part.charges.attempted;
  total.charges.succeeded += part.charges.succeeded;
  total.charges.failed += part.charges.failed;
  total.campaigns.queued += part.campaigns.queued;
  total.campaigns.sent += part.campaigns.sent;
  total.campaigns.failed += part.campaigns.failed;
  total.sla.breached += part.sla.breached;
  total.sla.notified += part.sla.notified;
  total.webhooks.delivered += part.webhooks.delivered;
  total.webhooks.failed += part.webhooks.failed;
  total.reminders.sent += part.reminders.sent;
  total.reviews.sent += part.reviews.sent;
  total.accounting.pushed += part.accounting.pushed;
  total.accounting.failed += part.accounting.failed;
  total.tokensPurged += part.tokensPurged;
  total.scanSessionsPurged += part.scanSessionsPurged;
  for (const error of part.errors) total.errors.push(`${shopName}: ${error}`);
}

/** Every job for one shop. Each is isolated so one failure is not all of them. */
async function runShop(shopId: string, summary: JobsSummary): Promise<void> {
  try { await runStaffPushForShop(shopId); } catch (error) { summary.errors.push(`phone notifications: ${message(error)}`); }
  try {
    const recurring = await runDueRecurringInvoicesForShop(shopId);
    summary.recurring.created += recurring.created;
    summary.charges.attempted += recurring.charges.attempted;
    summary.charges.succeeded += recurring.charges.succeeded;
    summary.charges.failed += recurring.charges.failed;
    for (const error of recurring.errors) {
      summary.errors.push(`recurring: ${error}`);
    }
  } catch (error) {
    summary.errors.push(`recurring: ${message(error)}`);
  }

  try {
    // Phase 1: write one queue row per newly qualifying event...
    const synced = await syncCampaignSends(shopId);
    summary.campaigns.queued += synced.scheduled;

    // ...phase 2: send the rows whose date has arrived. The engine caps each
    // pass at MAX_SENDS_PER_RUN and claims every row with a compare-and-set,
    // so an overlapping run finds nothing to claim rather than double-sending.
    const sent = await runDueCampaignSends(shopId);
    summary.campaigns.sent += sent.sent;
    summary.campaigns.failed += sent.failed;
    if (sent.firstProblem) {
      summary.errors.push(`campaigns: ${sent.firstProblem}`);
    }
  } catch (error) {
    summary.errors.push(`campaigns: ${message(error)}`);
  }

  try {
    // Accounting early: it pushes invoices, and the recurring job above may
    // have just stamped one. Running it later in the pass would leave that
    // invoice a pass behind for no reason.
    const accounting = await runIntegrationSyncForShop(shopId);
    summary.accounting.pushed += accounting.pushed;
    summary.accounting.failed += accounting.failed;
    for (const error of accounting.errors) {
      summary.errors.push(`accounting: ${error}`);
    }
  } catch (error) {
    summary.errors.push(`accounting: ${message(error)}`);
  }

  try {
    const sla = await runSlaChecksForShop(shopId);
    summary.sla.breached += sla.breached;
    summary.sla.notified += sla.notified;
    for (const error of sla.errors) {
      summary.errors.push(`sla: ${error}`);
    }
  } catch (error) {
    summary.errors.push(`sla: ${message(error)}`);
  }

  try {
    // Outbound webhooks: drain what emitEvent queued, with their own retries
    // and backoff. Isolated like everything else — a shop whose endpoint is
    // down must not stop the next shop's billing.
    const hooks = await runDueWebhookDeliveries(shopId);
    summary.webhooks.delivered += hooks.delivered;
    summary.webhooks.failed += hooks.failed;
  } catch (error) {
    summary.errors.push(`webhooks: ${message(error)}`);
  }

  try {
    // "You're booked in tomorrow" — the 24h window and the reminderSentAt claim
    // both live in lib/jobs/appointments.ts.
    const reminders = await runDueAppointmentRemindersForShop(shopId);
    summary.reminders.sent += reminders.sent;
    for (const error of reminders.errors) {
      summary.errors.push(`reminders: ${error}`);
    }
  } catch (error) {
    summary.errors.push(`reminders: ${message(error)}`);
  }

  try {
    // The post-pickup review ask. Its queue is the ticket's own pickedUpAt
    // stamp — see lib/jobs/reviews.ts.
    const reviews = await runDueReviewRequestsForShop(shopId);
    summary.reviews.sent += reviews.sent;
    for (const error of reviews.errors) {
      summary.errors.push(`reviews: ${error}`);
    }
  } catch (error) {
    summary.errors.push(`reviews: ${message(error)}`);
  }

  try {
    summary.tokensPurged += await purgeExpiredPortalTokens(shopId);
    summary.scanSessionsPurged += await purgeExpiredScanSessions(shopId);
  } catch (error) {
    summary.errors.push(`housekeeping: ${message(error)}`);
  }
}

function message(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/\s+/g, " ").trim().slice(0, 200);
}
