"use client";

import { useRef, useState } from "react";
import {
  Barcode,
  CheckCircle2,
  ClipboardPlus,
  KeyRound,
  LayoutGrid,
  Package,
  ShoppingCart,
  Table2,
  UserCheck,
} from "lucide-react";

import {
  EASY_MODE_TILES,
  FULL_VIEW_PO_ROWS,
  FULL_VIEW_REPORT_ROWS,
  FULL_VIEW_STOCK_ROWS,
} from "./data";

type FullViewTab = "stock" | "po" | "reports";

const FULL_VIEW_TABS: { id: FullViewTab; label: string }[] = [
  { id: "stock", label: "Parts Stock" },
  { id: "po", label: "Purchase Orders" },
  { id: "reports", label: "Daily Reports" },
];

function badgeStyle(tone: "green" | "amber" | "red" | "blue") {
  switch (tone) {
    case "green":
      return { bg: "var(--lp-green-bg)", fg: "var(--lp-green-fg)" };
    case "amber":
      return { bg: "var(--lp-amber-bg)", fg: "var(--lp-amber-fg)" };
    case "blue":
      return { bg: "var(--lp-blue-bg)", fg: "var(--lp-blue-fg)" };
    case "red":
      return { bg: "var(--lp-red-bg)", fg: "var(--lp-red-fg)" };
  }
}

const TILE_ICONS = {
  "new-repair": ClipboardPlus,
  "quick-sale": ShoppingCart,
  pickup: CheckCircle2,
  lookup: Barcode,
  checkin: UserCheck,
  pin: KeyRound,
} as const;

const TILE_DETAILS: Record<string, string> = {
  "new-repair": "Opens 3-step touch intake with passcode notes & QR claim tag.",
  "quick-sale": "Tap popular cases, cables & tempered glass straight to checkout.",
  pickup: "Filters 5 tested devices with shelf bin numbers & balance due.",
  lookup: "Scans part barcode or searches live screen & battery stock.",
  checkin: "Pulls walk-in self-check-in forms straight into active tickets.",
  pin: "Locks the screen for a 2-second 4-digit technician handoff.",
};

export function TwoModeShowcase() {
  const [selectedTile, setSelectedTile] = useState<string>("new-repair");
  const [fullViewTab, setFullViewTab] = useState<FullViewTab>("stock");
  const fullTabRefs = useRef<Partial<Record<FullViewTab, HTMLButtonElement | null>>>({});

  const activeTile =
    EASY_MODE_TILES.find((t) => t.id === selectedTile) ?? EASY_MODE_TILES[0];

  const handleFullTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    let nextIdx = idx;
    if (e.key === "ArrowRight") {
      nextIdx = (idx + 1) % FULL_VIEW_TABS.length;
    } else if (e.key === "ArrowLeft") {
      nextIdx = (idx - 1 + FULL_VIEW_TABS.length) % FULL_VIEW_TABS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = FULL_VIEW_TABS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextId = FULL_VIEW_TABS[nextIdx].id;
    setFullViewTab(nextId);
    fullTabRefs.current[nextId]?.focus();
  };

  return (
    <section
      id="modes"
      aria-labelledby="modes-heading"
      className="scroll-mt-24 py-20 sm:py-24 lg:py-28"
    >
      <div className="lp-container">
        <div className="mx-auto max-w-[680px] text-center">
          <h2
            id="modes-heading"
            className="font-extrabold tracking-[-0.03em]"
            style={{
              fontSize: "clamp(1.95rem, 3.6vw, 2.85rem)",
              lineHeight: 1.12,
              color: "var(--lp-ink)",
            }}
          >
            Simple at the counter. Deep at the desk.
          </h2>
          <p
            className="mt-4 text-[16.5px] leading-[1.6] sm:text-[17.5px]"
            style={{ color: "var(--lp-muted)" }}
          >
            One workspace, two focused modes. Give front-desk tablets big touch
            buttons while keeping full inventory tables and purchase orders one
            switch away.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:mt-14 lg:grid-cols-2 lg:gap-8">
          {/* Card 1: Easy Mode (Touch Counter) */}
          <article className="lp-card lp-card-hover flex flex-col gap-7 p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
                  style={{
                    backgroundColor: "var(--lp-accent-soft)",
                    color: "var(--lp-accent-ink)",
                  }}
                >
                  <LayoutGrid className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3
                  className="text-[21px] font-bold tracking-[-0.02em]"
                  style={{ color: "var(--lp-ink)" }}
                >
                  Easy Mode (Touch Counter)
                </h3>
              </div>
              <p
                className="mt-3 text-[16px] leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Big 48px+ touch tiles designed for busy counter tablets. Start a
                repair intake, ring up a cable, or hand off a fixed phone with a
                thumb.
              </p>
            </div>

            {/* Interactive Touch Counter Preview */}
            <div
              className="flex flex-1 flex-col justify-between rounded-[16px] border p-4"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
              }}
            >
              <div>
                <div className="mb-3.5 flex items-center justify-between text-[13px]">
                  <span
                    className="font-semibold"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    Counter Tablet · Tap a tile
                  </span>
                  <span style={{ color: "var(--lp-faint)" }}>
                    48px+ touch targets
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {EASY_MODE_TILES.map((tile) => {
                    const Icon = TILE_ICONS[tile.id];
                    const isActive = selectedTile === tile.id;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => setSelectedTile(tile.id)}
                        aria-pressed={isActive}
                        className="flex min-h-[64px] cursor-pointer items-center gap-2.5 rounded-[14px] border px-3 py-3 text-left transition-colors duration-150"
                        style={{
                          backgroundColor: isActive
                            ? "var(--lp-accent)"
                            : "var(--lp-card)",
                          borderColor: isActive
                            ? "var(--lp-accent)"
                            : "var(--lp-border)",
                          color: isActive ? "var(--lp-accent-fg)" : "var(--lp-ink)",
                        }}
                      >
                        <span
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                          style={{
                            backgroundColor: isActive
                              ? "var(--lp-accent-fg-soft)"
                              : "var(--lp-accent-soft)",
                            color: isActive
                              ? "var(--lp-accent-fg)"
                              : "var(--lp-accent-ink)",
                          }}
                        >
                          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-bold leading-snug">
                            {tile.label}
                          </span>
                          <span
                            className="mt-0.5 block text-[12px] leading-snug"
                            style={{
                              color: isActive
                                ? "var(--lp-accent-fg-muted)"
                                : "var(--lp-faint)",
                            }}
                          >
                            {tile.sub}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className="mt-4 flex items-center justify-between gap-3 rounded-[12px] border px-3.5 py-2.5 text-[13px]"
                style={{
                  backgroundColor: "var(--lp-card)",
                  borderColor: "var(--lp-border)",
                }}
              >
                <span style={{ color: "var(--lp-muted)" }}>
                  <strong style={{ color: "var(--lp-ink)" }}>
                    {activeTile.label}:
                  </strong>{" "}
                  {TILE_DETAILS[activeTile.id]}
                </span>
              </div>
            </div>
          </article>

          {/* Card 2: Full View (Desk & Inventory) */}
          <article className="lp-card lp-card-hover flex flex-col gap-7 p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
                  style={{
                    backgroundColor: "var(--lp-accent-soft)",
                    color: "var(--lp-accent-ink)",
                  }}
                >
                  <Table2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3
                  className="text-[21px] font-bold tracking-[-0.02em]"
                  style={{ color: "var(--lp-ink)" }}
                >
                  Full View (Desk &amp; Inventory)
                </h3>
              </div>
              <p
                className="mt-3 text-[16px] leading-[1.6]"
                style={{ color: "var(--lp-muted)" }}
              >
                Clean, scannable tables for parts stock, suppliers, purchase
                orders, and daily close-out reports—all backed by the exact same
                shop database.
              </p>
            </div>

            {/* Structured Desk & Inventory Preview */}
            <div
              className="flex flex-1 flex-col overflow-hidden rounded-[16px] border"
              style={{
                backgroundColor: "var(--lp-surface)",
                borderColor: "var(--lp-border)",
              }}
            >
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
                style={{ borderColor: "var(--lp-border)" }}
              >
                <div
                  role="tablist"
                  aria-label="Full View desk tables"
                  className="inline-flex flex-wrap items-center gap-1"
                >
                  {FULL_VIEW_TABS.map((tab, idx) => {
                    const active = fullViewTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          fullTabRefs.current[tab.id] = el;
                        }}
                        id={`lp-full-tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-controls={`lp-full-panel-${tab.id}`}
                        tabIndex={active ? 0 : -1}
                        onClick={() => setFullViewTab(tab.id)}
                        onKeyDown={(e) => handleFullTabKeyDown(e, idx)}
                        className="cursor-pointer rounded-[8px] px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors duration-150"
                        style={{
                          backgroundColor: active
                            ? "var(--lp-card)"
                            : "transparent",
                          color: active ? "var(--lp-ink)" : "var(--lp-muted)",
                          boxShadow: active ? "var(--lp-shadow-tab)" : "none",
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <span
                  className="lp-nums inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                  style={{
                    backgroundColor:
                      fullViewTab === "stock"
                        ? "var(--lp-red-bg)"
                        : fullViewTab === "po"
                          ? "var(--lp-amber-bg)"
                          : "var(--lp-green-bg)",
                    color:
                      fullViewTab === "stock"
                        ? "var(--lp-red-fg)"
                        : fullViewTab === "po"
                          ? "var(--lp-amber-fg)"
                          : "var(--lp-green-fg)",
                  }}
                >
                  <Package className="h-3 w-3" aria-hidden="true" />
                  {fullViewTab === "stock"
                    ? "2 below reorder"
                    : fullViewTab === "po"
                      ? "1 PO in transit"
                      : "Today balanced"}
                </span>
              </div>

              <div
                id={`lp-full-panel-${fullViewTab}`}
                role="tabpanel"
                aria-labelledby={`lp-full-tab-${fullViewTab}`}
                key={fullViewTab}
                className="lp-panel-in flex-1 overflow-x-auto"
              >
                {fullViewTab === "stock" ? (
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr
                        className="border-b text-[12px] font-semibold"
                        style={{
                          backgroundColor: "var(--lp-card-subtle)",
                          borderColor: "var(--lp-border)",
                          color: "var(--lp-faint)",
                        }}
                      >
                        <th className="px-4 py-2.5 font-semibold">Part</th>
                        <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">
                          Supplier
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold">
                          Qty
                        </th>
                        <th className="px-4 py-2.5 text-right font-semibold">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody
                      className="divide-y"
                      style={{
                        backgroundColor: "var(--lp-card)",
                        borderColor: "var(--lp-border)",
                      }}
                    >
                      {FULL_VIEW_STOCK_ROWS.map((row) => {
                        const badge = badgeStyle(row.tone);
                        return (
                          <tr key={row.sku}>
                            <td className="px-4 py-2.5">
                              <div
                                className="font-semibold"
                                style={{ color: "var(--lp-ink)" }}
                              >
                                {row.part}
                              </div>
                              <div
                                className="lp-nums text-[11.5px]"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                {row.sku}
                              </div>
                            </td>
                            <td
                              className="hidden px-3 py-2.5 sm:table-cell"
                              style={{ color: "var(--lp-muted)" }}
                            >
                              {row.supplier}
                            </td>
                            <td
                              className="lp-nums px-3 py-2.5 text-right font-bold"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              {row.onHand}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <span
                                className="inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                                style={{
                                  backgroundColor: badge.bg,
                                  color: badge.fg,
                                }}
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : fullViewTab === "po" ? (
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr
                        className="border-b text-[12px] font-semibold"
                        style={{
                          backgroundColor: "var(--lp-card-subtle)",
                          borderColor: "var(--lp-border)",
                          color: "var(--lp-faint)",
                        }}
                      >
                        <th className="px-4 py-2.5 font-semibold">Order</th>
                        <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">
                          Supplier
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold">
                          Total
                        </th>
                        <th className="px-4 py-2.5 text-right font-semibold">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody
                      className="divide-y"
                      style={{
                        backgroundColor: "var(--lp-card)",
                        borderColor: "var(--lp-border)",
                      }}
                    >
                      {FULL_VIEW_PO_ROWS.map((row) => {
                        const badge = badgeStyle(row.tone);
                        return (
                          <tr key={row.po}>
                            <td className="px-4 py-2.5">
                              <div
                                className="lp-nums font-semibold"
                                style={{ color: "var(--lp-ink)" }}
                              >
                                {row.po}
                              </div>
                              <div
                                className="text-[11.5px]"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                {row.items}
                              </div>
                            </td>
                            <td
                              className="hidden px-3 py-2.5 sm:table-cell"
                              style={{ color: "var(--lp-muted)" }}
                            >
                              {row.supplier}
                            </td>
                            <td
                              className="lp-nums px-3 py-2.5 text-right font-bold"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              {row.total}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <span
                                className="inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                                style={{
                                  backgroundColor: badge.bg,
                                  color: badge.fg,
                                }}
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr
                        className="border-b text-[12px] font-semibold"
                        style={{
                          backgroundColor: "var(--lp-card-subtle)",
                          borderColor: "var(--lp-border)",
                          color: "var(--lp-faint)",
                        }}
                      >
                        <th className="px-4 py-2.5 font-semibold">Category</th>
                        <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">
                          Volume
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold">
                          Total
                        </th>
                        <th className="px-4 py-2.5 text-right font-semibold">
                          Note
                        </th>
                      </tr>
                    </thead>
                    <tbody
                      className="divide-y"
                      style={{
                        backgroundColor: "var(--lp-card)",
                        borderColor: "var(--lp-border)",
                      }}
                    >
                      {FULL_VIEW_REPORT_ROWS.map((row) => {
                        const badge = badgeStyle(row.tone);
                        return (
                          <tr key={row.metric}>
                            <td className="px-4 py-2.5">
                              <div
                                className="font-semibold"
                                style={{ color: "var(--lp-ink)" }}
                              >
                                {row.metric}
                              </div>
                              <div
                                className="text-[11.5px] sm:hidden"
                                style={{ color: "var(--lp-faint)" }}
                              >
                                {row.count}
                              </div>
                            </td>
                            <td
                              className="lp-nums hidden px-3 py-2.5 sm:table-cell"
                              style={{ color: "var(--lp-muted)" }}
                            >
                              {row.count}
                            </td>
                            <td
                              className="lp-nums px-3 py-2.5 text-right font-bold"
                              style={{ color: "var(--lp-ink)" }}
                            >
                              {row.amount}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <span
                                className="inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold"
                                style={{
                                  backgroundColor: badge.bg,
                                  color: badge.fg,
                                }}
                              >
                                {row.note}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
