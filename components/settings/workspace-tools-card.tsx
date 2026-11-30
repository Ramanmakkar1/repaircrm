"use client";

import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import {
  SHOP_TYPE_LIST,
  WORKSPACE_MODULES,
  type ShopTypeId,
} from "@/lib/shop-profile-ui";

/**
 * Quiet owner workspace preferences inside Settings.
 * Real shop owners manage their shop type and optional counter tools here
 * instead of having a demo bar or switcher in the app header.
 */
export function WorkspaceToolsCard() {
  const ctx = useShopProfile();
  if (!ctx || ctx.role !== "OWNER") return null;

  const { profile, switchShopType, toggleModule } = ctx;

  return (
    <Card>
      <CardHeader
        icon={SlidersHorizontal}
        title="Shop type & workspace tools"
        description="Choose which tools appear on your counter and sidebar. Saved locally until synced."
      />
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="settings-shop-type"
            className="text-[14px] font-semibold text-foreground"
          >
            Repair shop focus
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <select
              id="settings-shop-type"
              value={profile.shopType}
              onChange={(e) => switchShopType(e.target.value as ShopTypeId)}
              className="h-10 min-w-[240px] flex-1 rounded-md border border-border-strong bg-surface px-3 text-[14px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {SHOP_TYPE_LIST.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
            <Button variant="outline" asChild className="pointer-coarse:h-12">
              <Link href="/setup">Open 5-step setup</Link>
            </Button>
          </div>
        </div>

        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {WORKSPACE_MODULES.map((mod) => (
            <li key={mod.id}>
              <label className="flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className="text-[14px] font-semibold text-foreground">
                    {mod.label}
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {mod.description}
                  </span>
                </span>
                <Switch
                  checked={profile.enabledModules[mod.id]}
                  onCheckedChange={(next) => toggleModule(mod.id, next)}
                  aria-label={mod.label}
                />
              </label>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
