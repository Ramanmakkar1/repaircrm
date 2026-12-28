"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, ChevronRight, Loader2, Plus, X } from "lucide-react";

import { ScanButton } from "@/components/scan/scan-button";
import { Dialog, DialogOverlay, DialogPortal, RememberOpener, useReturnFocus } from "@/components/ui/dialog";
import { ICONS } from "@/components/ui/icons";
import { StatusPill } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { SEARCH_INPUT_PROPS } from "@/components/ui/auto-focus";
import { resolveScanAction } from "@/app/(app)/scan/actions";
import type { ScanResult } from "@/lib/scan/types";
import { OPEN_SEARCH } from "./open-search-button";
import { arrangeResults, TYPE_LABEL, type SearchGroup, type SearchItem, type SearchResponse } from "./types";
import { canOpen } from "@/lib/page-access";
import { LIST_FOR, localMatches, PLACES, startTiles, type Row } from "./places";
import { ArtIcon, artKeyFromSrc, isHomeArt, pictureSrc } from "@/components/ui/art";

/* -------------------------------------------------------------------------- */
/* What the sheet offers before anything is typed                              */
/* -------------------------------------------------------------------------- */

interface Section {
  key: string;
  label: string;
  rows: Row[];
  /** "See all 'marquez' in Repairs": the full list with the same search. */
  more?: { label: string; href: string };
  /** Start tiles are drawn as picture boxes, not rows. */
  tiles?: boolean;
}

/** What the sheet last heard back, tagged with the words it answers. */
interface Answer {
  query: string;
  groups: SearchGroup[];
  failed: boolean;
}

interface Selection {
  rows: Row[];
  index: number;
}

const NO_GROUPS: SearchGroup[] = [];
const NO_SELECTION: Selection = { rows: [], index: 0 };
const SearchIcon = ICONS.search;
const DEBOUNCE_MS = 200;
const MIN_QUERY = 2;
const RECENT_KEY = "rf_search_recent";
const RECENT_MAX = 5;

function itemRow(item: SearchItem): Row {
  return {
    id: `${item.type}-${item.id}`,
    title: item.title,
    subtitle: item.subtitle,
    badge: item.badge,
    price: item.price,
    href: item.href,
    picture: item.picture,
    initials: item.initials,
    icon: item.type === "invoice" ? ICONS.invoice : item.type === "estimate" ? ICONS.estimate : undefined,
  };
}

function readRecent(): Row[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((row): row is Row => typeof row?.href === "string" && row.href.startsWith("/") && typeof row?.title === "string").slice(0, RECENT_MAX)
      : [];
  } catch {
    return [];
  }
}

function rememberRecent(row: Row) {
  try {
    const next = [
      { id: `recent-${row.href}`, title: row.title, subtitle: row.subtitle, href: row.href, picture: row.picture, initials: row.initials },
      ...readRecent().filter((entry) => entry.href !== row.href),
    ].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Not remembered on this device; search still works.
  }
}

/* -------------------------------------------------------------------------- */
/* The sheet                                                                   */
/* -------------------------------------------------------------------------- */

export function CommandPalette({
  open,
  onOpenChange,
  role = "OWNER",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Who is signed in: only what this role can open is offered. */
  role?: string;
}) {
  const router = useRouter();

  const [query, setQuery] = React.useState("");
  // The answer is tagged with the words it answers, so "loading" and "failed"
  // are read off it and a keystroke needs no state reset.
  const [answer, setAnswer] = React.useState<Answer | null>(null);
  const [selection, setSelection] = React.useState<Selection>(NO_SELECTION);
  const [recent, setRecent] = React.useState<Row[]>([]);
  /**
   * The words an Enter was pressed on before their answer came back. A barcode
   * gun types the code and presses Enter in the same instant, so the Enter is
   * held until the answer arrives and then opens its first row.
   */
  const [enterFor, setEnterFor] = React.useState<string | null>(null);

  const listRef = React.useRef<HTMLDivElement>(null);
  // Esc or Close puts the cursor back on the Search button; picking a row is a
  // trip to another screen, which decides its own focus.
  const focusBack = useReturnFocus();

  const q = query.trim();
  const searchable = open && q.length >= MIN_QUERY;
  const answered = answer !== null && answer.query === q ? answer : null;
  const loading = searchable && answered === null;
  const failed = searchable && answered !== null && answered.failed;
  // The previous words' rows stay on screen while the next ones load, so the
  // list never blinks empty between keystrokes.
  const groups = searchable && answer !== null && !answer.failed ? answer.groups : NO_GROUPS;

  // Every way out (Close, Esc, Ctrl-K again, picking a row) comes through here.
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!next) {
        setQuery("");
        setAnswer(null);
        setSelection(NO_SELECTION);
        setEnterFor(null);
      } else {
        setRecent(readRecent());
      }
      onOpenChange(next);
    },
    [onOpenChange],
  );

  // Ctrl-K / Cmd-K from anywhere in the app.
  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOpen(!open);
    }
    // Any screen can open the sheet (a not-found page's "Search the shop").
    const onOpenRequest = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_SEARCH, onOpenRequest);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_SEARCH, onOpenRequest);
    };
  }, [open, setOpen]);

  // Opened by the Search button (not through setOpen): read the recent list then.
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a browser-only list when the sheet opens
    if (open) setRecent(readRecent());
  }, [open]);

  // Debounced fetch.
  React.useEffect(() => {
    if (!searchable) return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/app-search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((res) => (res.ok ? (res.json() as Promise<SearchResponse>) : Promise.reject(res.status)))
        .then((data) => {
          if (!cancelled) setAnswer({ query: q, groups: data.groups, failed: false });
        })
        .catch(() => {
          if (!cancelled) setAnswer({ query: q, groups: [], failed: true });
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, searchable]);

  const sections = React.useMemo<Section[]>(() => {
    if (q.length === 0) {
      const out: Section[] = [{ key: "start", label: "Start", rows: startTiles(role), tiles: true }];
      // The list is kept on the device, which staff share: another role's pages are left out.
      const mine = recent.filter((row) => canOpen(role, row.href));
      if (mine.length > 0) out.push({ key: "recent", label: "Opened lately", rows: mine });
      return out;
    }
    const out: Section[] = [];
    const { exact, groups: arranged } = arrangeResults(groups);
    if (exact.length > 0) out.push({ key: "exact", label: "Top match", rows: exact.map(itemRow) });
    for (const group of arranged) {
      const list = LIST_FOR[group.type];
      out.push({
        key: group.type,
        label: TYPE_LABEL[group.type] ?? group.label,
        rows: group.items.map(itemRow),
        more: list ? { label: `See all in ${TYPE_LABEL[group.type]}`, href: `${list}?q=${encodeURIComponent(q)}` } : undefined,
      });
    }
    const local = localMatches(q, role);
    if (local.starts.length > 0) out.push({ key: "start", label: "Start", rows: local.starts });
    if (local.places.length > 0) out.push({ key: "places", label: "Go to", rows: local.places });
    return out;
  }, [q, groups, recent, role]);

  /** Flat, in render order: what the arrow keys walk. */
  const rows = React.useMemo(() => sections.flatMap((section) => section.rows), [sections]);
  const active = selection.rows === rows ? selection.index : -1;
  const select = (index: number) => setSelection({ rows, index });

  React.useEffect(() => {
    if (active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = React.useCallback(
    (row: Row | { href: string }) => {
      if ("title" in row && q.length > 0 && !row.id.startsWith("go-") && !row.id.startsWith("start-")) rememberRecent(row);
      focusBack.leaveFocus();
      setOpen(false);
      router.push(row.href);
    },
    [setOpen, router, q, focusBack],
  );

  // The answer to a held Enter is here: open its first row, as Enter does.
  // Typing again drops the held Enter (see the field's onChange).
  const heldRow = enterFor !== null && enterFor === q && answered !== null ? rows[0] : undefined;
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- acts on the search answer arriving (a network event): closes the sheet and navigates
    if (heldRow) go(heldRow);
  }, [heldRow, go]);

  function onKeyDown(event: React.KeyboardEvent) {
    // Enter before the answer is back (a scan, or quick typing): hold it rather
    // than do nothing, or open a row the previous words found.
    if (event.key === "Enter" && loading && active < 0) {
      event.preventDefault();
      setEnterFor(q);
      return;
    }
    if (rows.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      select((active + 1) % rows.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      select(active <= 0 ? rows.length - 1 : active - 1);
    } else if (event.key === "Enter") {
      // Enter with nothing picked opens the first answer: what was typed is what was meant.
      const row = rows[active >= 0 ? active : 0];
      if (row && (active >= 0 || q.length >= MIN_QUERY)) {
        event.preventDefault();
        go(row);
      }
    }
  }

  let cursor = -1; // running index across sections, matching `rows`

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onKeyDown={onKeyDown}
          onCloseAutoFocus={focusBack.onCloseAutoFocus}
          className={cn(
            // A full-screen sheet on a phone; a tall panel from the top of a tablet,
            // so the on-screen keyboard leaves the answers visible.
            "rf-search-sheet fixed inset-0 z-50 flex flex-col bg-background outline-none",
            "sm:inset-auto sm:left-1/2 sm:top-[3dvh] sm:max-h-[min(90dvh,860px)] sm:w-[94vw] sm:max-w-3xl sm:-translate-x-1/2 sm:rounded-2xl sm:border sm:border-border sm:shadow-xl",
            "rf-overlay",
          )}
        >
          <RememberOpener onOpen={focusBack.remember} />
          <DialogPrimitive.Title className="sr-only">Search the shop</DialogPrimitive.Title>

          {/* ---------------------------------------------------- the field */}
          <div className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-3 pb-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:rounded-t-2xl sm:px-4 sm:pt-3">
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-border-strong bg-background px-3.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
              {loading ? (
                <Loader2 aria-hidden className="size-[18px] shrink-0 animate-spin text-muted-foreground" />
              ) : (
                <SearchIcon aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
              )}
              <input
                {...SEARCH_INPUT_PROPS}
                // The person opened Search to type, so the keyboard is wanted here.
                autoFocus
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setEnterFor(null);
                }}
                placeholder="Name, phone or repair #"
                aria-label="Search the shop: name, phone or number"
                role="combobox"
                aria-expanded
                aria-controls="rf-command-list"
                aria-activedescendant={active >= 0 && rows[active] ? `rf-cmd-${active}` : undefined}
                className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear what you typed"
                  className="-mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X aria-hidden className="size-4" />
                </button>
              ) : null}
            </label>
            {/* Scanning a serial, a shelf label or a printed work order opens that record. */}
            <ScanButton
              variant="outline"
              size="icon"
              className="size-11 rounded-lg"
              label="Scan a barcode"
              title="Scan to open a record"
              description="A serial, a shelf label, or a printed work order."
              onScan={async (hit) => {
                const result = await resolveScanAction(hit.value);
                if (result.kind === "none") {
                  setQuery(result.value);
                  return `No exact match — searching for ${result.value}`;
                }
                go({ href: result.href });
                return openedLabel(result);
              }}
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[14px] font-semibold text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden className="size-[18px]" />
              <span className="hidden min-[400px]:inline">Close</span>
              <span className="sr-only min-[400px]:hidden">Close search</span>
            </button>
          </div>

          {/* -------------------------------------------------- the answers */}
          <div
            id="rf-command-list"
            ref={listRef}
            role="listbox"
            aria-label="Search results"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-4"
          >
            {q.length > 0 && rows.length === 0 ? (
              <NothingFound query={q} loading={loading} failed={failed} />
            ) : (
              sections.map((section) => (
                <section key={section.key} aria-label={section.label} className="mb-4 last:mb-0">
                  <h3 className="px-1 pb-2 text-[13px] font-semibold text-muted-foreground">{section.label}</h3>
                  <div className={section.tiles ? "grid grid-cols-2 gap-2" : "flex flex-col gap-1.5"}>
                    {section.rows.map((row) => {
                      cursor += 1;
                      const index = cursor;
                      const props = {
                        id: `rf-cmd-${index}`,
                        "data-index": index,
                        role: "option" as const,
                        "aria-selected": index === active,
                        onMouseMove: () => {
                          if (index !== active) select(index);
                        },
                        onClick: () => go(row),
                      };
                      return section.tiles ? (
                        <StartTile key={row.id} {...props} row={row} active={index === active} />
                      ) : (
                        <ResultRow key={row.id} {...props} row={row} active={index === active} />
                      );
                    })}
                  </div>
                  {section.more ? (
                    <button
                      type="button"
                      onClick={() => go({ href: section.more!.href })}
                      className="mt-1.5 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg text-[14px] font-semibold text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {section.more.label}
                      <ArrowRight aria-hidden className="size-4" />
                    </button>
                  ) : null}
                </section>
              ))
            )}
            {q.length === 0 ? <Places role={role} onGo={(href) => go({ href })} /> : null}
          </div>

          {/* Keyboard hints only where there is a keyboard and a mouse. */}
          <div className="hidden h-10 shrink-0 items-center gap-4 border-t border-border px-4 text-caption text-muted-foreground pointer-fine:flex">
            <span>↑ ↓ to move</span>
            <span>Enter to open</span>
            <span>Esc to close</span>
            <span className="ml-auto">Try #1012, INV-1012 or a phone number</span>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */

type OptionProps = {
  id: string;
  "data-index": number;
  role: "option";
  "aria-selected": boolean;
  onMouseMove: () => void;
  onClick: () => void;
};

/** A start box: a picture you recognise and a plain name, like the Home tiles. */
function StartTile({ row, active, ...props }: OptionProps & { row: Row; active: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "group flex min-h-16 flex-col gap-2 rounded-xl border bg-surface p-3 text-left transition-[border-color,box-shadow] duration-200 hover:shadow-sm motion-reduce:transition-none sm:flex-row sm:items-center sm:gap-3 sm:px-3.5",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-ring" : "border-border hover:border-border-strong",
      )}
    >
      <span className="relative w-fit shrink-0">
        <ArtIcon art={row.picture} size="lg" />
        {row.add ? (
          <span className="absolute -bottom-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-surface bg-accent text-accent-foreground">
            <Plus aria-hidden className="size-3" strokeWidth={2.75} />
          </span>
        ) : null}
      </span>
      <span className="mt-auto flex min-w-0 flex-col gap-0.5 sm:mt-0">
        <span className="text-[15px] font-semibold leading-tight text-foreground">{row.title}</span>
        {row.subtitle ? <span className="text-[13px] leading-snug text-muted-foreground">{row.subtitle}</span> : null}
      </span>
    </button>
  );
}

/** One answer: a picture (a device, a product, initials for a person), a title, one line, and its status. */
function ResultRow({ row, active, ...props }: OptionProps & { row: Row; active: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "flex min-h-16 w-full items-center gap-3 rounded-xl border bg-surface p-2 pr-3 text-left transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-ring bg-surface-hover" : "border-border hover:border-ring",
      )}
    >
      <ResultPicture row={row} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-semibold leading-tight text-foreground">{row.title}</span>
        {row.subtitle ? <span className="truncate text-[13px] leading-snug text-muted-foreground">{row.subtitle}</span> : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {row.price ? <span className="text-[15px] font-semibold tabular-nums text-foreground">{row.price}</span> : null}
        {row.badge ? <StatusPill size="sm" dot={false} tone="neutral" label={row.badge} /> : null}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

function ResultPicture({ row }: { row: Row }) {
  const box = "relative flex size-11 shrink-0 items-center justify-center overflow-hidden";
  const photo = "relative flex size-12 shrink-0 items-center justify-center overflow-hidden";
  if (row.initials) {
    return (
      <span aria-hidden className={cn(box, "rounded-full bg-accent-soft text-[14px] font-semibold text-foreground")}>
        {row.initials}
      </span>
    );
  }
  if (row.picture?.startsWith("/files/")) {
    // A shop's own photo needs the signed-in session, so it cannot use the image optimiser.
    // eslint-disable-next-line @next/next/no-img-element
    return <span className={cn(photo, "rf-photo-frame rounded-lg border border-border")}><img src={row.picture} alt="" loading="lazy" className="size-full object-cover" /></span>;
  }
  if (row.picture && (isHomeArt(row.picture) || !pictureSrc(row.picture)) && artKeyFromSrc(row.picture)) {
    // A decorative Home picture: an icon, the same in both themes. Devices and parts stay photos.
    return <ArtIcon art={row.picture} size="lg" className="size-11 rounded-lg [&>svg]:size-5" />;
  }
  if (row.picture) {
    return (
      <span className={cn(photo, "rf-photo-frame rounded-lg border border-border")}>
        <Image src={pictureSrc(row.picture) ?? row.picture} alt="" fill sizes="48px" className="object-contain p-1" />
      </span>
    );
  }
  const Icon = row.icon ?? ICONS.search;
  return (
    <span aria-hidden className={cn(box, "rounded-lg bg-surface-hover text-foreground")}>
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  );
}

/** Every other place in the app, as big plain-word buttons. */
function Places({ role, onGo }: { role: string; onGo: (href: string) => void }) {
  return (
    <section aria-label="Go to" className="mt-4">
      <h3 className="px-1 pb-2 text-[13px] font-semibold text-muted-foreground">Go to</h3>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {PLACES.filter((place) => canOpen(role, place.href) && !place.id.startsWith("go-new") && place.id !== "go-home").map((place) => {
          const Icon = place.icon ?? ICONS.search;
          return (
            <button
              key={place.id}
              type="button"
              onClick={() => onGo(place.href)}
              className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-left text-[14px] font-medium text-foreground transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2.5 sm:px-3"
            >
              <Icon aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
              <span className="line-clamp-2 min-w-0 leading-tight">{place.title}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** "Opening iPhone 14 Case" — what the scanner shows before it steps aside. */
function openedLabel(result: Exclude<ScanResult, { kind: "none" }>): string {
  if (result.kind === "product") return `Opening ${result.product.name}`;
  if (result.kind === "serial") return `Opening ${result.serial.productName} · ${result.serial.serial}`;
  return `Opening ${result.label}`;
}

function NothingFound({ query, loading, failed }: { query: string; loading: boolean; failed: boolean }) {
  const title = failed
    ? "Search isn't working right now"
    : loading
      ? "Looking…"
      : query.length < MIN_QUERY
        ? "Keep typing…"
        : `Nothing called “${query}”`;
  const hint = failed
    ? "Check the connection and try again in a moment."
    : loading || query.length < MIN_QUERY
      ? null
      : "Try a last name, the last 4 digits of a phone, or a number like #1012.";
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <ArtIcon art="customers-cards" size="2xl" />
      <p className="text-lead font-semibold text-foreground">{title}</p>
      {hint ? <p className="max-w-sm text-body text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
