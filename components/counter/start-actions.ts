/**
 * Home's two big start buttons, tailored to the shop type (lib/shop-profile-ui):
 * a phone shop gets New repair + New sale, a TV shop New drop-off +
 * Appointments, and so on.
 *
 * Pure (no `next/*`, no React), so the rules can be tested on their own.
 */

import type { EnabledModules, PrimaryActionDef, ShopTypePreset } from "@/lib/shop-profile-ui";

/** Before the shop's setup is known (or with no preset): the register's everyday pair starts with New repair. */
export const DEFAULT_PRIMARY: PrimaryActionDef = {
  label: "New repair",
  shortSubtitle: "Check in",
  subtitle: "Check in a device",
  href: "/tickets/new",
  icon: "wrench",
};

export function primaryActionFor(preset: ShopTypePreset | null | undefined): PrimaryActionDef {
  return preset?.primaryAction ?? DEFAULT_PRIMARY;
}

/**
 * The shop type's second button, unless the role may not see money or the shop
 * switched that module off; then its fallback, unless that is money too.
 * A technician cannot sell (the register is money), so they usually get the
 * repair button on its own rather than a door that opens onto "not found".
 */
export function secondaryActionFor(
  preset: ShopTypePreset | null | undefined,
  canSeeMoney: boolean,
  enabledModules: Partial<EnabledModules> | null | undefined,
): PrimaryActionDef | null {
  if (!preset) return null;
  const allowed = (action: PrimaryActionDef) =>
    !(action.money && !canSeeMoney) && !(action.requiresModule && enabledModules && enabledModules[action.requiresModule] === false);
  if (allowed(preset.secondaryAction)) return preset.secondaryAction;
  return allowed(preset.fallbackSecondaryAction) ? preset.fallbackSecondaryAction : null;
}
