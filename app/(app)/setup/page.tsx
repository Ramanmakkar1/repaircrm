import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";

import { requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/comms";
import { db } from "@/lib/db";
import { paymentsLive } from "@/lib/payments";
import { formatBps } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { PageHeader, ShortLabel } from "@/components/ui/page-header";
import { OnboardingWizard, type WizardData } from "@/components/onboarding/wizard";
import { isStepKey, readOnboarding, resumeStep } from "@/components/onboarding/steps";
import { readPublicHub } from "@/components/settings/hub-meta";

export const metadata = { title: "Set up your shop · Repairs helper" };
export const dynamic = "force-dynamic";

/**
 * /setup — where a brand new shop lands straight after signup.
 *
 * Everything the five cards need is loaded here, on the server, and handed
 * down as plain props. The wizard itself keeps no progress: the resume point
 * comes from `Shop.settings.onboarding` (or an explicit `?step=` query param
 * from the `/counter` setup progress bar), so closing the tab mid-way and
 * coming back tomorrow reopens the same card.
 *
 * Owner-only. It sets the shop's tax rate and creates staff accounts, which is
 * not a technician's screen even on their first day; the actions behind it
 * re-check the role anyway.
 */
export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const [session, params] = await Promise.all([requireUser(), searchParams]);
  if (session.role !== "OWNER") redirect("/counter");

  const [shop, teamCount, productCount, sampleTicket, owner] = await Promise.all([
    db.shop.findUnique({
      where: { id: session.shopId },
      select: {
        name: true,
        slug: true,
        phone: true,
        address1: true,
        city: true,
        state: true,
        postalCode: true,
        taxRateBps: true,
        settings: true,
        stripeAccountId: true,
      },
    }),
    db.user.count({ where: { shopId: session.shopId, active: true } }),
    db.product.count({ where: { shopId: session.shopId } }),
    // Something real to send to the printer. A brand new shop has none, and
    // the card simply leaves that button out rather than offering a 404.
    db.ticket.findFirst({
      where: { shopId: session.shopId },
      orderBy: { createdAt: "desc" },
      select: { id: true, number: true },
    }),
    db.user.findUnique({ where: { id: session.userId }, select: { name: true } }),
  ]);

  if (!shop) redirect("/counter");

  const state = readOnboarding(shop.settings);
  const shopUrl = `${appUrl()}/s/${shop.slug}`;
  const shopLinkLive = readPublicHub(shop.settings).enabled;
  const initialStep = isStepKey(params.step) ? params.step : resumeStep(state);

  const data: WizardData = {
    initialStep,
    completed: state.completed ?? [],
    skipped: state.skipped ?? [],
    shop: {
      ownerName: owner?.name ?? "",
      name: shop.name,
      phone: shop.phone ?? "",
      address1: shop.address1 ?? "",
      city: shop.city ?? "",
      state: shop.state ?? "",
      postalCode: shop.postalCode ?? "",
      // The input is a percentage the way a human writes it; the column is
      // basis points. Zero shows as blank so the field reads as "unanswered"
      // rather than "answered, nil".
      taxRate: shop.taxRateBps > 0 ? formatBps(shop.taxRateBps).replace("%", "") : "",
    },
    teamCount,
    productCount,
    paymentsLive: paymentsLive(),
    stripeConnected: Boolean(shop.stripeAccountId),
    portalUrl: `${appUrl()}/portal`,
    shopUrl,
    // Drawn here, on the server, so no QR library reaches the browser; only
    // when the link is on (the Ready step offers it only then).
    shopQr: shopLinkLive ? await QRCode.toDataURL(shopUrl, { margin: 1, width: 320 }) : "",
    shopLinkLive,
    sampleTicket,
  };

  return (
    <div className="flex flex-col gap-5 pb-4">
      <PageHeader
        title="Set up your shop"
        description="Five short steps. Anything can wait until later."
        actions={
          <Button asChild variant="ghost" className="sm:hidden">
            <Link href="/counter">
              <ShortLabel short="Leave">Leave setup for now</ShortLabel>
            </Link>
          </Button>
        }
      />
      <OnboardingWizard data={data} />
    </div>
  );
}
