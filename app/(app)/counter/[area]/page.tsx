import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canSeeMoney } from "@/lib/money-access";
import { locationWhere } from "@/lib/location";
import { requestNow } from "@/lib/now";
import { hubTilePhoto, TOUCH_WORKSPACES, workspaceActions, workspaceGroups, workspacePhoto } from "@/lib/touch-workspace";
import { artIcon } from "@/components/ui/art";
import { StatusPill } from "@/components/ui/badge";
import { NavGroup, NavRow } from "@/components/ui/nav-rows";
import { PageHeader } from "@/components/ui/page-header";
import { hubCountKeys, hubCountWords, loadHubCounts } from "./hub-counts";

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  return { title: `${TOUCH_WORKSPACES[area]?.title ?? "Workspace"} · Repairs helper` };
}

/** The hubs Home links to. Any other hub address goes straight to its real page. */
const LINKED_HUBS = new Set(["invoices", "tools"]);

/**
 * A second-level hub (Money, More tools): every place as a row under a plain
 * heading, so a long list is scanned by group, not hunted through a wall of
 * boxes. The rows that lead to work waiting on someone carry the live number
 * ("5 unpaid", "2 ready").
 */
export default async function TaskWorkspace({ params }: { params: Promise<{ area: string }> }) {
  const [{ area }, user, branch] = await Promise.all([params, requireUser(), locationWhere()]);
  const workspace = TOUCH_WORKSPACES[area];
  if (!workspace) notFound();
  // A money hub is a money page: a technician gets the same 404 as /invoices or /pos.
  if (workspace.money && !canSeeMoney(user.role)) notFound();
  // Only Money (/counter/invoices) and More tools (/counter/tools) are linked from Home.
  // The other hubs repeated a page that already exists, so an old bookmark lands there.
  if (!LINKED_HUBS.has(area)) redirect(workspace.route);
  const actions = workspaceActions(workspace, user.role);
  const hero = workspacePhoto(area);
  const counts = await loadHubCounts(hubCountKeys(actions, user.role), user, branch, requestNow());

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader title={workspace.title} />
      {workspace.steps.length ? (
        <ol aria-label={`${workspace.title} steps`} className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-muted-foreground">
          {workspace.steps.map((step, index) => (
            <li key={step} className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-full border border-border text-xs font-semibold">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      ) : null}
      <nav aria-label={workspace.title} className="flex flex-col gap-6">
        {workspaceGroups(actions).map((group) => (
          <NavGroup key={group.label || "all"} id={`hub-${group.label}`} label={group.label || undefined}>
            {group.actions.map((action) => {
              const count = action.count ? counts[action.count] : undefined;
              const words = action.count && typeof count === "number" ? hubCountWords(action.count, count) : null;
              // Waiting work is a pill with its word at the end of the row; anything else is the row's live line.
              const alert = action.alert && count ? words ?? undefined : undefined;
              const detail = !action.alert && words && count ? words : action.description;
              return (
                <NavRow
                  key={`${action.href}|${action.label}`}
                  href={action.href}
                  icon={artIcon(hubTilePhoto(action, hero))}
                  title={action.label}
                  detail={detail}
                  trailing={alert ? <StatusPill tone="danger" label={alert} /> : undefined}
                  inline
                  // The first two are what the hub is for; the rest load on tap.
                  prefetch={actions.indexOf(action) < 2 ? undefined : false}
                />
              );
            })}
          </NavGroup>
        ))}
      </nav>
    </div>
  );
}
