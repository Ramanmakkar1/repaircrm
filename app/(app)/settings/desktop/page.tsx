import { Monitor, Usb } from "lucide-react";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatInZone } from "@/lib/shop-time";
import { loadShopZone } from "@/components/billing/print-queries";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PairCodePanel, PairedPcList, type PairedPc } from "@/components/diagnostics/desktop-pairing";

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
  const [rows, zone] = await Promise.all([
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
  ]);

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
    </div>
  );
}
