# Repairs helper: touch / POS style guide

Every signed-in screen follows the Home screen (`app/(app)/counter/page.tsx`): it
should feel like a shop's register, not a back-office system. Staff are standing,
busy and non-technical. One screen, one decision, big targets, pictures where a
picture helps, plain words.

## Principles

1. **Pictures first.** Things you pick are shown as pictures (a device, a product,
   a person's initials), not as rows of text.
2. **One primary action per screen.** One black button (`Button` default). Anything
   else is outline or lives behind "More".
3. **Few choices at a time.** A tab row shows the 4-6 views people use all day;
   the rest sit behind one "More" or in the tab row's scroll. A card shows a title,
   one line, at most three facts, and one status.
4. **Big and calm.** Targets are 48px or taller (CSS lifts `a[data-slot=button]`
   and `a[data-touch-control]` to 48px in Easy mode). Titles 18px+, body 14px+.
   Plenty of space; no dense tables in Easy mode.
5. **Words, never colour alone.** Status always shows its word (StatusBadge /
   StatusPill). Counts are numbers in a pill, not just a red dot.
6. **Same vocabulary everywhere.** Repairs, Appointments, Customers, Enquiries,
   Invoices, Recurring invoices, Estimates, Stock, Suppliers, Sell, Home, Back,
   Settings. "Book appointment", never "visit" or "New Appointment". No
   "ticket" in Easy mode copy (use "repair"). Sentence case on every label
   and button ("New invoice", not "New Invoice").
7. **Nothing removed.** Easy mode reorganises; every feature stays reachable.
   Full mode (account menu) keeps the dense tables and bulk actions.

## Building blocks (use these, do not invent new ones)

| Need | Use | File |
| --- | --- | --- |
| Picture box on Home | `HomeTile` | `components/counter/home-tile.tsx` |
| Picture box for a stock group | `PictureTile` | `components/counter/picture-tile.tsx` |
| A menu of places (Settings, More) | `NavGroup` + `NavRow` | `components/ui/nav-rows.tsx` |
| Steps of a flow, states of a repair | `stepClass` + `StepWords` | `components/ui/step-line.tsx` |
| Row of pill views (All / Unpaid / ...) | `FilterTabs` | `components/ui/filter-tabs.tsx` |
| A record in a list | `RecordCard` + `RecordGrid` | `components/ui/record-card.tsx` |
| Picture for a record | `PhotoVisual`, `InitialsVisual`, `IconVisual` | same |
| A small fact on a card | `MetaChip` | same |
| Status | `StatusBadge` / `StatusPill` | `components/ui/badge.tsx` |
| Page title + one action | `PageHeader`, the button's words in `ShortLabel` ("Add" on a phone, "Add customer" wider) | `components/ui/page-header.tsx` |
| Related screens beside a list's title | `HeaderLinks` (buttons; one "..." on a phone) | `components/ui/header-links.tsx` |
| A record's other actions | `data-action-row` on their container | `app/globals.css` |
| The pinned next step | `StickyActionBar` (`inline` for a form) | `components/ui/sticky-action-bar.tsx` |
| Week or day arrows on a phone | `PeriodNav` | `components/ui/period-nav.tsx` |
| A list's search box | `ListSearch` | `components/inventory/list-search.tsx` |
| Empty list | `EmptyState` with `icon`, and `actionLabel` + `actionHref` | `components/ui/empty-state.tsx` |
| Device picture | `DeviceVisual` | `components/dashboard/device-visual.tsx` |
| Loading screen | `ListPageSkeleton` for a list, `PageHeaderSkeleton`, `RecordCardsSkeleton`, `PictureTileGridSkeleton` | `components/ui/skeleton.tsx` |
| Focus a field on arrival | `useFineAutoFocus` (never bare `autoFocus` on a form) | `components/ui/auto-focus.ts` |
| A search field | `{...SEARCH_INPUT_PROPS}` (type=search, Search key) | same |
| "Done · Undo" | `toastWithUndo` | `components/ui/undo-toast.ts` |
| Open the search sheet from a page | `OpenSearchButton` / `openSearch()` | `components/search/open-search-button.tsx` |

Colours come only from the theme tokens in `app/globals.css` (`bg-surface`,
`border-border`, `text-muted-foreground`, `bg-accent`, `ring`, ...). No hex, no
`bg-white` (exception: the white canvas behind a product photo, which is shot on
white in every theme). Light and dark must both work.

## Page recipes

### Boxes (Home, POS, stock groups)
Picture boxes, two across on a phone and three from a tablet. Every box has its
own photo from `public/images/home`, `products` or `catalog`, and it shows what
the label says; no two boxes on one screen share one
(`tests/hub-pictures.test.ts`). Only the first few prefetch.

### Menu of places (More, Money, Settings)
Title, then `NavGroup`s of `NavRow`s: a plain heading and one panel of rows, each
an icon, a name, one line and its state in words at the end.

The phone has four tabs, so **More** (`/counter/tools`, `lib/touch-workspace.ts`)
holds every place that is not one of them, the everyday ones first
(`tests/touch-workspace.test.ts` checks it for each role). A new screen gets a row
there. `inline` on a row keeps a short state ("2 new") at its end on a phone.

### List (Repairs, Invoices, Estimates, Customers, Enquiries, Stock, Orders, ...)
1. `PageHeader`: title, ONE primary action, and a line under the title only when
   it says something the title does not ("10 open · 2 ready · 8 late").
   On a phone the action shares the title's row and says one word.
2. One large search field (min 48px, searches as you type) and, if needed, one
   "Filters" button.
3. `FilterTabs` for the main views, with counts, under the search.
4. Easy mode: `RecordGrid` of `RecordCard`: one panel, a hairline between rows.
   Where the list is 768px or wider the parts are columns (who, status, facts,
   amount on the right); narrower, they stack under the title. At most three
   facts. Late is said in words and a red pill, never a red box round the row.
   Full mode: keep the existing table.
   A rare action on a row (Edit, Deactivate) goes in one row menu on a phone
   (`RecordWithActions menu`), never a strip of buttons under every row.
5. Empty state that names the next action.
6. Pagination as two big buttons (Previous / Next) with "Page 2 of 5".

### Detail (a repair, an invoice, a customer)
The header sits straight on the page (no box): title, status, the single next
action as a big black button, then simple sections. A repair shows one progress
line. No coloured side stripes. Facts as label/value pairs, not nested cards.
On a phone the header has no box, the next step is pinned (`StickyActionBar`),
and everything else is the **action row**: put `data-action-row` on the buttons'
container and it becomes one panel of icon-over-word tiles, four at most and then
More. `data-phone-hide` leaves one out of the row; it must then be in that page's
More menu.

### Form (new repair, new invoice, new customer)
Already one screen with optional "more details". Keep it: at most four visible
inputs, everything else behind one toggle.

## Page headers (one system)

- **One title size.** `PageHeader` draws every list and form title at 22px on a
  phone and 24px from `sm`. A detail page that builds its own hero uses
  `PAGE_TITLE_CLASS` on its h1. Hubs (Home and the box screens) are 26px.
- **One way back.** The controls row's Back returns to where the person came
  from, with that list's filters (the Pickup counter, a filtered Repairs list,
  the customer they were on), and falls back to the screen above when there is
  no earlier screen in the visit. It says where it goes ("Back to Repairs").
  Do not add text back links ("< All invoices") or back chips in a page.
- **No breadcrumbs in Easy mode.** `Breadcrumbs` (and `PageHeader`'s
  `breadcrumbs`) are hidden in Easy mode by CSS; Full mode keeps them.
- **Nothing above the title.** The title is the first thing in the page, so
  it sits at the same height on every screen.

## The controls row, Needs you and search

- Phone: the shop's name with its branch under it (with 2+ locations it opens
  the choice), or a chevron and the name of where Back goes; then Search, New
  repair, the **Needs you** bell and the account as plain icons, 48px each.
  From a tablet up: Back, the shop, Search, New repair, the bell, the account.
- **Needs you** counts ready for pickup, customer replies, overdue repairs,
  new enquiries, unpaid invoices (not for technicians) and low stock. Home's
  list, the bell and the badge on the phone tab bar's Home all read the same
  counts (`components/counter/attention*.ts`), so they can never disagree.
- **Search** finds names, phones with any punctuation, and numbers written
  `1012`, `#1012`, `INV-1012`, `R-1012` or `repair 1012`.

## Touch, keyboard and the bottom of the screen

- Easy-mode touch rules live in `app/globals.css` under
  `[data-touch-workspace="true"]`. The attribute is on `<html>` while the app
  is open, so dialogs, sheets, menus and selects (portalled to `<body>`) get
  the 48px rules too. Do not re-add per-dialog size hacks.
- **No auto-focus on touch.** Focusing a field on arrival opens the on-screen
  keyboard over the picture choices. Use `useFineAutoFocus()` (focuses only
  with a mouse or trackpad), or check `prefersFinePointer()` in a Radix
  `onOpenAutoFocus`. A sheet the person opened *to type* (search) may focus.
- Search fields spread `SEARCH_INPUT_PROPS`; other fields set `enterKeyHint`
  (`next`, `done`, `send`) so the keyboard's return key says what it does.
- The viewport uses `interactive-widget=resizes-content`: fixed Next / Save /
  Pay bars ride above the keyboard.
- **Navigation never disappears.** A phone has the tab bar (four places and
  Ask); from 768px the labelled rail takes over, and from 1280px it is a 240px
  sidebar with the branch and the staff switch at its foot. The same in Easy
  mode and Full view (`components/shell/rail-items.ts`).
- **A new screen or step starts at its title.** A step change scrolls to the
  top at once, and a sheet keeps its button on screen while its form scrolls.
- **Back never hops sideways.** Opening Appointments from the tab bar while
  on Purchase orders, Back goes to Appointments' parent (Home), not "Back to
  Purchase orders". A record in another section (the customer a repair was
  opened from) and Home's hubs still count as "where I came from".
- **Pinned bars** sit exactly on the tab bar (`--rf-tabbar`, which carries the
  device's bottom inset, from `env()` or Capacitor's variable on Android), are
  solid, and `<main>` leaves room under the page for them. Use `StickyActionBar`;
  a `sticky` bar with a hand-worked offset floats mid-page.
- **Keyboard up** (a phone, a field in focus, a short screen): the tab bar steps
  aside in CSS, so the pinned Save rests on the keyboard.
- The bottom belongs to the tab bar and the flows' Next bars. In Easy mode
  Ask lives in the tab bar / slim rail; the wide Ask bar shows on Home and its
  hubs from 1024px. Full view adds the round Ask button from 768px. The
  register (/pos) has no floating Ask: it covered the total and Pay. `<main>`
  keeps `--rf-dock-space` free at its foot. Toasts rise from the bottom, above
  the tab bar and any pinned button (`--rf-pinned`), and go to the top while a
  sheet is open.
- **Whole-row targets.** A checkbox or switch sits inside a `<label>` row, and
  that row is the 48px target (globals.css lifts any such label, and any
  `[data-touch-row]`). A link in a table cell or a card header fills the row.
- **Rows of tabs or chips** scroll sideways on a phone and fade at the edge
  that has more (`data-scroll-fade`); never let a label be cut with no sign.

## Feedback

- **Toasts**: 16px, a 48px close, a 44px Undo. `toast.error` stays until
  closed and adds "Try again..." when the message does not say what to do.
  Use `toastWithUndo` for anything that can be put back (10 seconds, "Undo").
- **Taps**: every in-app link shows a slim bar across the top while the next
  screen loads; picture tiles also dim with a spinner (`LinkPending`). Give a
  route a `loading.tsx` built from the shared skeletons when it is slow.
- **Empty and error screens**: a plain icon, one plain sentence, one line of what
  to do and one big button. The in-app error and not-found screens follow it.

## Pictures

`public/images/products/*.webp` (device and part photos) and
`public/images/home/*.webp` (tile photos): 768x768 WebP on white, generic and
unbranded, with provenance in `docs/catalog-*-provenance.json`. A new picture
needs the same style (photoreal studio shot on white, no logos, no text).
