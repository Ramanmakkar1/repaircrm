import { activeLocations, currentLocationId } from "@/lib/location";
import { readUiPrefs } from "@/lib/prefs";
import { requireLiveUser } from "@/lib/session-guard";
import { db } from "@/lib/db";
import { formatBps } from "@/lib/money";
import { readOnboarding } from "@/components/onboarding/steps";
import { AppShell } from "@/components/shell/app-shell";
import type { ServerShopContext } from "@/components/shop-profile/shop-profile-provider";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { HardwareScanRouter } from "@/components/scan/hardware-scan-router";
import { NativePush } from "@/components/native/native-push";
import { sttEnabled } from "@/lib/ai";
import { canSeeMoney } from "@/lib/money-access";
import { loadOpenDrawer } from "@/components/pos/drawer-data";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Not just `requireUser()`: this also re-checks, once per request, that the
  // session has not been invalidated by a password change or a deactivation,
  // and that no forced password change is outstanding.
  const user = await requireLiveUser();

  // The branch switcher's data. A single-location shop gets a one-item list,
  // and the topbar renders nothing at all for it.
  // Display preferences come off the request cookie, so the shell renders at
  // the right density and the rail at the right width on the FIRST byte — no
  // hydrate-then-snap.
  const [locations, locationId, prefs, shop, teamCount, productCount] = await Promise.all([
    activeLocations(user.shopId),
    currentLocationId(),
    readUiPrefs(),
    db.shop.findUnique({
      where: { id: user.shopId },
      select: {
        id: true,
        slug: true,
        name: true,
        phone: true,
        email: true,
        address1: true,
        city: true,
        state: true,
        postalCode: true,
        taxRateBps: true,
        logoUrl: true,
        logoPath: true,
        stripeAccountId: true,
        settings: true,
        timezone: true,
        _count: { select: { tickets: true, customers: true } },
      },
    }),
    db.user.count({ where: { shopId: user.shopId, active: true } }),
    db.product.count({ where: { shopId: user.shopId } }),
  ]);

  // The drawer light in the top bar: only for whoever handles the till.
  const drawer = canSeeMoney(user.role)
    ? await loadOpenDrawer(user.shopId, user.userId, shop?.timezone ?? null)
    : undefined;

  const onboarding = readOnboarding(shop?.settings);
  const addressParts = [shop?.address1, shop?.city, shop?.state, shop?.postalCode].filter(Boolean);
  const serverShop: ServerShopContext = {
    shopId: user.shopId,
    shopSlug: shop?.slug ?? "",
    shopName: shop?.name ?? "",
    shopPhone: shop?.phone ?? "",
    shopEmail: shop?.email ?? "",
    shopAddress: addressParts.join(", "),
    shopTaxRate:
      shop && shop.taxRateBps > 0
        ? formatBps(shop.taxRateBps).replace("%", "")
        : "",
    shopTaxRateBps: shop?.taxRateBps ?? 0,
    hasLogo: Boolean(shop?.logoUrl || shop?.logoPath),
    logoUrl: shop?.logoUrl ?? null,
    // Live demo is completely self-contained on `/demo` (zero DB login/writes).
    // Real signed-in app accounts NEVER display a Demo bar or "Switch shop type".
    isDemoShop: false,
    hasExistingSetup: Boolean(
      onboarding.finishedAt ||
        (shop && (shop._count.tickets > 0 || shop._count.customers > 0)),
    ),
    onboarding: {
      completed: onboarding.completed ?? [],
      skipped: onboarding.skipped ?? [],
      finishedAt: onboarding.finishedAt ?? null,
      dismissed: onboarding.dismissed === true,
      shopName: shop?.name ?? "",
      shopPhone: shop?.phone ?? "",
      shopTaxRateBps: shop?.taxRateBps ?? 0,
      teamCount,
      productCount,
      stripeConnected: Boolean(shop?.stripeAccountId),
    },
  };

  return (
    <AppShell
      user={{ name: user.name, email: user.email, role: user.role }}
      serverShop={serverShop}
      locations={locations}
      currentLocationId={locationId}
      prefs={prefs}
      assistant={{ enabled: true, cloud: sttEnabled() }}
      drawer={drawer}
    >
      {/* Production only; see the note in the component. */}
      <RegisterServiceWorker />
      {/* USB scan-gun support: resolve a gun scan anywhere and jump to it. */}
      <HardwareScanRouter />
      {/* Native push registration; renders nothing outside the iOS / Android app. */}
      <NativePush />
      {children}
    </AppShell>
  );
}
