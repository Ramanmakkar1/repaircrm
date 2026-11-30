"use client";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ACTIONS } from "@/components/ui/icons";
import { useAppInstall } from "./install-provider";

export function InstallAppItem() {
  const app = useAppInstall();
  if (!app || app.installed) return null;
  const Icon = ACTIONS.install;
  return <DropdownMenuItem onSelect={() => app.install()} className="min-h-10 text-[14px]">
    <Icon className="size-[18px] text-muted-foreground" aria-hidden />Install app
  </DropdownMenuItem>;
}
