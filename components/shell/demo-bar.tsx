"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Cpu,
  Laptop,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tv,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/components/ui/cn";
import { useShopProfile } from "@/components/shop-profile/shop-profile-provider";
import { SHOP_TYPE_LIST, type ShopTypeId } from "@/lib/shop-profile-ui";

function ShopTypeIcon({
  id,
  className,
}: {
  id: ShopTypeId;
  className?: string;
}) {
  switch (id) {
    case "phone_tablet":
      return <Smartphone className={className} aria-hidden />;
    case "computer_laptop":
      return <Laptop className={className} aria-hidden />;
    case "console_microsoldering":
      return <Cpu className={className} aria-hidden />;
    case "tv_electronics":
      return <Tv className={className} aria-hidden />;
  }
}

/**
 * Slim top Demo Bar rendered STRICTLY in Demo mode only (`isDemo === true`).
 * Real shop accounts and TECH accounts NEVER see this bar or "Switch shop type".
 */
export function DemoBar() {
  const ctx = useShopProfile();
  if (!ctx || !ctx.isDemo) return null;

  const { preset, switchShopType, resetDemo } = ctx;

  return (
    <div
      role="region"
      aria-label="Live demo controls"
      data-demo-bar="true"
      className="shrink-0 border-b border-border bg-accent-soft text-foreground print:hidden"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-1.5 sm:px-6 xl:px-12">
        <div className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <Sparkles className="size-3" aria-hidden />
          </span>
          <span className="truncate text-accent-soft-foreground">
            Demo · {preset.name}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "inline-flex !min-h-9 h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] font-semibold text-foreground transition-colors sm:px-3",
                  "hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                )}
              >
                <ShopTypeIcon id={preset.id} className="size-3.5 text-accent-soft-foreground" />
                <span>Switch shop type</span>
                <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="text-[12px] font-semibold text-muted-foreground">
                Preview another repair shop type
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {SHOP_TYPE_LIST.map((item) => {
                const active = item.id === preset.id;
                return (
                  <DropdownMenuItem
                    key={item.id}
                    onSelect={() => {
                      switchShopType(item.id);
                      toast.success(`Switched demo to ${item.name}`, {
                        position: "bottom-right",
                      });
                    }}
                    className="flex items-start gap-2.5 py-2.5"
                  >
                    <ShopTypeIcon
                      id={item.id}
                      className="mt-0.5 size-4 shrink-0 text-accent-soft-foreground"
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[13.5px] font-semibold text-foreground">
                        {item.name}
                      </span>
                      <span className="line-clamp-1 text-[12px] text-muted-foreground">
                        {item.highlights.join(" · ")}
                      </span>
                    </span>
                    {active ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-accent-soft-foreground" aria-hidden />
                    ) : null}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          <Link
            href="/setup"
            className={cn(
              "inline-flex !min-h-9 h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] font-semibold text-foreground transition-colors sm:px-3",
              "hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <SlidersHorizontal className="size-3.5 text-muted-foreground" aria-hidden />
            <span>Run setup</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              resetDemo();
              toast.success("Demo reset to default Phone & Tablet setup", {
                position: "bottom-right",
              });
            }}
            className={cn(
              "inline-flex !min-h-9 h-9 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted-foreground transition-colors sm:px-2.5",
              "hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <RotateCcw className="size-3.5" aria-hidden />
            <span>Reset demo</span>
          </button>
        </div>
      </div>
    </div>
  );
}
