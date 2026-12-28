# The till (POS-first layout)

Branch `ui/pos-till`, November 2026. Replaces the calm "Today" Home and the
white sidebar with a counter terminal. Design mockups:
`../pos-mockups/` (outside the repo) and the Figma board "Repairs helper — POS
direction".

## The frame

Every signed-in screen has the same four zones:

| Zone | What | Code |
|---|---|---|
| Left rail (dark, 104px) | Sell, Repairs, Customers, Stock, Reports, More; Settings and Switch (staff PIN) at the foot | `components/shell/app-sidebar.tsx`, `tillRail()` in `rail-items.ts` |
| Top bar | Shop name (Back deeper in), search, branch, **New repair**, Ask, bell, account. Only New repair is filled; the rest have no outlines | `components/shell/workspace-controls.tsx` |
| Work area | Products, check-in steps, payment pad, the change | per screen |
| Right panel | The bill (or "This repair" at check-in) with the one big button at its foot | `components/pos/till-bill.tsx`, `intake/summary.tsx` (`till`) |

`/pos` and Easy-mode `/tickets/new` are full-bleed "till screens"
(`isTillScreen` in `app-shell.tsx`); every other page keeps the normal gutter.
On a phone the rail becomes the bottom tabs: Sell, Repairs, Customers, More, Ask.

## The POS screen, row by row

Cleaned up on 30 November 2026 to read like a shop till rather than a page of
boxes (fewer outlines, lighter type, one filled button per area):

1. **Tabs**: Products / Ready for pickup, plain text with the chosen one
   filled. On the right, the one extra for that tab: **Custom item** on
   Products, **From repair** (bill a repair that isn't marked ready) on Pickups,
   and the phone-scanner pairing (tablet and computer only; a phone already
   has the camera button).
2. **Search** with the camera scan button inside its right edge, and a
   **shelf picker** (All products, Screen guards, Batteries…) beside it in
   place of the old row of chips.
3. **Product tiles**: photo, name, a stock pill, price and a round plus.
4. **The bill**: compact lines (a 40px − 1 + stepper and bin; Easy mode's 48px
   floor is lifted off those on purpose), Subtotal and Tax, the total in a
   soft band, then **Pay** and the three shortcuts **Cash · Card · Split**.

There is no cash-drawer light in the top bar and no "drawer is closed" note on
the payment screen any more. Shops that count a float still open, count and
close drawers from **More → Cash drawers** (`/pos/drawers`). Front desk sees only
today's drawer there and counts it without being told the expected total; the
history, short/over and the end-of-day report are the owner's.

## Home

`/counter` is no longer a page: it sends the counter (owner, front desk) to
`/pos` and a technician to `/tickets` (`tillHomeHref`). Shops with the counter
POS module switched off land on Repairs. Every old "Home" link keeps working.

## Three jobs, one way into each

1. **Buy** — Sell is open; tap tiles or scan; Pay.
2. **Drop off** — New repair (top bar) → Customer, Device, Problem, Details →
   Checked in (print stub, text receipt, take a deposit, check in another).
   A quoted price can go on the bill in one tap ("Put the $129 quote on the bill").
3. **Pick up** — the "Ready for pickup" tab in Sell (or "Take payment at the
   till" on a ready repair, which opens `/pos?ticket=<id>`) → the repair is on
   the bill with its deposit off → add a case → Pay → **Hand over device**.
   Shops with the counter POS module switched off keep the "Make invoice" button
   on ready repairs instead of sending them to `/pos`.

## Paying

Pay, Cash, Card and Split all open the payment screen (`payment-screen.tsx`): every
way to pay at once, a number pad and suggested notes for cash, the change live.
Cash + card uses the same single number pad for the cash part (with Half and
smaller note chips), calculates the card balance automatically, and tells the
cashier what to key into the card machine.
The confirm button is drawn at the foot of the bill on tablet and desktop
(portalled from the tender form), and in a fixed bottom bar above the tab bar
on phones (`< md`). The tender logic and card machines are the existing
`TenderForm` (`tender-dialog.tsx`, `inline` mode); checkout is the existing
`checkoutAction`.

The paid screen (`till-paid.tsx`) shows the change, then Print / Email / No
receipt; with a repair on the bill the big button is Hand over device
(`markPickedUpAction`), otherwise New sale.

Rules worth knowing:

- A deposit is held as store credit until a bill uses it, so both the customer
  chip on the bill and the payment screen only show store credit *beyond* the
  deposit already taken off this bill.
- Front desk and owners can create a new customer right from the till's customer
  picker (name plus phone or email) via `createCustomerAction` (`noRedirect=1`)
  and attach them immediately without losing the cart.
- Cash is taken whether or not a drawer is open; drawers are optional and live in More.
- The pickup list is scoped to the branch on screen, like the Repairs board.

## Not changed

No schema or migration changes. Server-side the only additions are reads (ready
repairs and quotes on `/pos`); the app layout and `/pos` no longer read the
open cash drawer.
