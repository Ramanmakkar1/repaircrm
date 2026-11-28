"use client";

import * as React from "react";
import {
  completeShopSetup,
  computeRealOnboardingProgress,
  computeSetupProgress,
  defaultShopProfile,
  dismissSetupProgressBar,
  getShopTypePreset,
  isDemoDefaultShopName,
  readShopProfile,
  resetDemoShopProfile,
  SHOP_PROFILE_EVENT,
  storageKeyForScope,
  switchDemoShopType,
  toggleWorkspaceModule,
  updateShopTypeForScope,
  type EnabledModules,
  type ProfileScope,
  type RealOnboardingInput,
  type SetupProgressSummary,
  type ShopBasics,
  type ShopProfileUiState,
  type ShopTypeId,
  type ShopTypePreset,
  type WorkspaceModuleId,
} from "@/lib/shop-profile-ui";

export interface ServerShopContext {
  shopId: string;
  shopSlug: string;
  shopName: string;
  shopPhone: string;
  shopEmail?: string;
  shopAddress: string;
  shopTaxRate: string;
  shopTaxRateBps: number;
  hasLogo: boolean;
  logoUrl?: string | null;
  /** True only for the seeded demo tenant (`slug === "demo"`). */
  isDemoShop: boolean;
  /**
   * True when the shop already has real activity or completed server onboarding,
   * so existing real shops are never forced back into `/setup`.
   */
  hasExistingSetup: boolean;
  /** Live 5-step PostgreSQL onboarding snapshot from `Shop.settings.onboarding`. */
  onboarding?: RealOnboardingInput;
}

export interface ShopProfileContextValue {
  hydrated: boolean;
  isDemo: boolean;
  role: string;
  userEmail: string;
  serverShop: ServerShopContext;
  profile: ShopProfileUiState;
  preset: ShopTypePreset;
  displayShopName: string;
  displayLogoUrl: string | null;
  setupProgress: SetupProgressSummary;
  switchShopType: (shopType: ShopTypeId) => void;
  saveSetup: (payload: {
    shopType: ShopTypeId;
    basics: ShopBasics;
    enabledModules: EnabledModules;
  }) => void;
  toggleModule: (moduleId: WorkspaceModuleId, enabled: boolean) => void;
  dismissSetupBar: () => void;
  resetDemo: () => void;
}

const ShopProfileContext = React.createContext<ShopProfileContextValue | null>(null);

export function ShopProfileProvider({
  serverShop,
  userRole,
  userEmail,
  children,
}: {
  serverShop: ServerShopContext;
  userRole: string;
  userEmail: string;
  children: React.ReactNode;
}) {
  // Strict rule: Demo mode UI (Demo Bar + Switch shop type) is NEVER active
  // for real shops or TECH accounts.
  const isDemo = serverShop.isDemoShop && userRole === "OWNER";

  const scope = React.useMemo<ProfileScope>(
    () => (isDemo ? { kind: "demo" } : { kind: "shop", shopId: serverShop.shopId }),
    [isDemo, serverShop.shopId],
  );

  const fallbackBasics = React.useMemo<Partial<ShopBasics>>(
    () => ({
      name: serverShop.shopName,
      phone: serverShop.shopPhone,
      email: serverShop.shopEmail || userEmail,
      address: serverShop.shopAddress,
      taxRate: serverShop.shopTaxRate,
      currency: "USD",
      logoDataUrl: null,
    }),
    [
      serverShop.shopName,
      serverShop.shopPhone,
      serverShop.shopEmail,
      serverShop.shopAddress,
      serverShop.shopTaxRate,
      userEmail,
    ],
  );

  const [profile, setProfile] = React.useState<ShopProfileUiState>(() =>
    defaultShopProfile("phone_tablet", fallbackBasics),
  );
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    const sync = () => {
      setProfile(readShopProfile(scope, fallbackBasics));
      setHydrated(true);
    };
    sync();

    const key = storageKeyForScope(scope);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === key) sync();
    };
    const onCustom = () => sync();

    window.addEventListener("storage", onStorage);
    window.addEventListener(SHOP_PROFILE_EVENT, onCustom);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(SHOP_PROFILE_EVENT, onCustom);
    };
  }, [scope, fallbackBasics]);

  const preset = React.useMemo(
    () => getShopTypePreset(profile.shopType),
    [profile.shopType],
  );

  const displayShopName = React.useMemo(() => {
    const custom = profile.basics.name.trim();
    if (isDemo) {
      return isDemoDefaultShopName(custom) || custom.toLowerCase() === "your shop"
        ? preset.demoShopName
        : custom;
    }
    const serverName = serverShop.shopName.trim();
    if (serverName.length > 0 && serverName.toLowerCase() !== "your shop") {
      return serverName;
    }
    if (custom.length > 0 && custom.toLowerCase() !== "your shop") return custom;
    return preset.name;
  }, [profile.basics.name, isDemo, preset.demoShopName, preset.name, serverShop.shopName]);

  const displayLogoUrl = profile.basics.logoDataUrl || serverShop.logoUrl || null;

  const setupProgress = React.useMemo(() => {
    if (serverShop.onboarding) {
      return computeRealOnboardingProgress(serverShop.onboarding);
    }
    return computeSetupProgress(profile, {
      hasLogo: serverShop.hasLogo,
      taxRateBps: serverShop.shopTaxRateBps,
      hasShopName:
        serverShop.shopName.trim().length >= 2 &&
        serverShop.shopName !== "Demo Repair Shop",
      hasPhone: serverShop.shopPhone.trim().length >= 5,
      hasEmail: Boolean((serverShop.shopEmail || userEmail).includes("@")),
    });
  }, [
    serverShop.onboarding,
    profile,
    serverShop.hasLogo,
    serverShop.shopTaxRateBps,
    serverShop.shopName,
    serverShop.shopPhone,
    serverShop.shopEmail,
    userEmail,
  ]);

  const switchShopType = React.useCallback(
    (nextType: ShopTypeId) => {
      const next = isDemo
        ? switchDemoShopType(nextType, fallbackBasics)
        : updateShopTypeForScope(scope, nextType, fallbackBasics);
      setProfile(next);
    },
    [isDemo, scope, fallbackBasics],
  );

  const saveSetup = React.useCallback(
    (payload: {
      shopType: ShopTypeId;
      basics: ShopBasics;
      enabledModules: EnabledModules;
    }) => {
      const next = completeShopSetup(scope, payload);
      setProfile(next);
    },
    [scope],
  );

  const toggleModule = React.useCallback(
    (moduleId: WorkspaceModuleId, enabled: boolean) => {
      const next = toggleWorkspaceModule(scope, moduleId, enabled, fallbackBasics);
      setProfile(next);
    },
    [scope, fallbackBasics],
  );

  const dismissSetupBar = React.useCallback(() => {
    const next = dismissSetupProgressBar(scope, fallbackBasics);
    setProfile(next);
  }, [scope, fallbackBasics]);

  const resetDemo = React.useCallback(() => {
    if (!isDemo) return;
    const next = resetDemoShopProfile(fallbackBasics);
    setProfile(next);
  }, [isDemo, fallbackBasics]);

  const value = React.useMemo<ShopProfileContextValue>(
    () => ({
      hydrated,
      isDemo,
      role: userRole,
      userEmail,
      serverShop,
      profile,
      preset,
      displayShopName,
      displayLogoUrl,
      setupProgress,
      switchShopType,
      saveSetup,
      toggleModule,
      dismissSetupBar,
      resetDemo,
    }),
    [
      hydrated,
      isDemo,
      userRole,
      userEmail,
      serverShop,
      profile,
      preset,
      displayShopName,
      displayLogoUrl,
      setupProgress,
      switchShopType,
      saveSetup,
      toggleModule,
      dismissSetupBar,
      resetDemo,
    ],
  );

  return (
    <ShopProfileContext.Provider value={value}>
      {children}
    </ShopProfileContext.Provider>
  );
}

export function useShopProfile(): ShopProfileContextValue | null {
  return React.useContext(ShopProfileContext);
}
