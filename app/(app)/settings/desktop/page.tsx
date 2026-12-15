import { FileQuestion, Monitor, Usb } from "lucide-react";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatInZone } from "@/lib/shop-time";
import { loadShopZone } from "@/components/billing/print-queries";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PairCodePanel, PairedPcList, type PairedPc } from "@/components/diagnostics/desktop-pairing";
import { UnlinkedReports, type UnlinkedReport } from "@/components/diagnostics/unlinked-reports";
import { EmptyState } from "@/components/ui/empty-state";
import { HOME_ART } from "@/components/counter/home-art";
import { customerLabel } from "@/components/customers/format";
import { listUnlinkedDiagnostics, recentTicketsForAttach } from "@/lib/diagnostics/store";

export const metadata = { title: "PC app · Repairs helper" };

/**
 * Settings → PC app: connect the shop-counter Windows app (desktop/) that
 * checks a phone over USB, and see / disconnect the PCs already connected.
 *
 * Everyone can connect a PC to their own login. Owners see every PC of the
 * shop; others see their own.
 */
export default async function DesktopAppSettingsPage() {
  const { shopId, userId, role } = await requireUser();
  const owner = role === "OWNER";
  const [rows, zone, unlinked, recent] = await Promise.all([
    db.desktopDevice.findMany({
      where: { shopId, pairedAt: { not: null }, ...(owner ? {} : { userId }) },
      orderBy: [{ revokedAt: { sort: "desc", nulls: "first" } }, { pairedAt: "desc" }],
      take: 50,
      select: {
        id: true,
        name: true,
        userId: true,
        lastUsedAt: true,
        pairedAt: true,
        revokedAt: true,
        user: { select: { name: true } },
      },
    }),
    loadShopZone(shopId),
    listUnlinkedDiagnostics(shopId),
    recentTicketsForAttach(shopId),
  ]);

  // Reports saved with no repair and no customer (QA 9.10).
  const reports: UnlinkedReport[] = unlinked.map((row) => {
    const device = [row.make, row.model].filter(Boolean).join(" ") || (row.platform === "ios" ? "iPhone" : "Android phone");
    return {
      id: row.id,
      device: row.serial || row.imei ? `${device} (${row.serial || row.imei})` : device,
      when: [formatInZone(row.createdAt, "MMM d, h:mm a", zone), row.createdBy?.name].filter(Boolean).join(" · "),
      result: `${row.passCount} passed · ${row.warnCount} to check · ${row.failCount} failed`,
      canDelete: owner || row.createdById === userId,
    };
  });
  const repairs = recent.map((ticket) => ({ number: ticket.number, label: `#${ticket.number} · ${customerLabel(ticket.customer)} · ${ticket.subject}`.slice(0, 120) }));

  const pcs: PairedPc[] = rows.map((row) => {
    const last = row.lastUsedAt ?? row.pairedAt;
    return {
      id: row.id,
      name: row.name,
      personName: row.user.name,
      mine: row.userId === userId,
      revoked: row.revokedAt !== null,
      lastUsed: last ? `Last used ${formatInZone(last, "MMM d, h:mm a", zone)}` : "Not used yet",
    };
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <PageHeader
        title="PC app"
        description="Plug a phone into the counter PC, press Diagnose, and the health report lands on the repair."
      />

      <Card>
        <CardHeader icon={Usb} title="Connect a PC" description="Open the Repairs helper PC app, choose Connect, and type the code." />
        <CardContent className="flex flex-col gap-4">
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[14px] leading-relaxed text-muted-foreground">
            <li>Install the Repairs helper PC app on the counter PC (Windows).</li>
            <li>Tap Get a code below. The code works once, for 10 minutes.</li>
            <li>Type it into the app. The PC then saves reports as you.</li>
          </ol>
          <PairCodePanel />
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          icon={Monitor}
          title={owner ? "PCs connected to this shop" : "Your connected PCs"}
          description="Disconnect a PC you no longer use, or one that was lost."
        />
        <PairedPcList pcs={pcs} />
      </Card>

      <Card>
        <CardHeader
          icon={FileQuestion}
          title="Reports not on a repair"
          description="Saved when Diagnose was pressed before a repair was picked. Put each on its repair, or delete it."
        />
        {reports.length === 0 ? (
          <EmptyState picture={HOME_ART.allClear} icon={FileQuestion} title="Every report is on a repair" hint="Reports saved without a repair show up here." />
        ) : (
          <UnlinkedReports reports={reports} repairs={repairs} />
        )}
      </Card>
    </div>
  );
}
