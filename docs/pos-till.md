# The till (POS-first layout)

Branch `ui/pos-till`, November 2026. Replaces the calm "Today" Home and the
white sidebar with a counter terminal. Design mockups:
`../pos-mockups/` (outside the repo) and the Figma board "Repairs helper — POS
direction".

## The frame

Every signed-in screen has the same four zones:

| Zone | What | Code |
|---|---|---|
| Left rail (dark, 92px) | Sell, Repairs, Customers, Stock, Reports, More; Settings and Switch (staff PIN) at the foot | `components/shell/app-sidebar.tsx`, `tillRail()` in `rail-items.ts` |
| Top bar | Shop name (Back deeper in), drawer light, search, **New repair**, Ask, bell, account | `components/shell/workspace-controls.tsx` |
| Work area | Products, check-in steps, payment pad, the change | per screen |
| Right panel | The bill (or "This repair" at check-in) with the one big button at its foot | `components/pos/till-bill.tsx`, `intake/summary.tsx` (`till`) |

`/pos` and Easy-mode `/tickets/new` are full-bleed "till screens"
(`isTillScreen` in `app-shell.tsx`); every other page keeps the normal gutter.
On a phone the rail becomes the bottom tabs: Sell, Repairs, Customers, More, Ask.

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

## Paying

Pay, Cash and Card all open the payment screen (`payment-screen.tsx`): every
way to pay at once, a number pad and suggested notes for cash, the change live.
The confirm button is drawn at the foot of the bill (portalled from the tender
form). The tender logic and card machines are the existing `TenderForm`
(`tender-dialog.tsx`, `inline` mode); checkout is the existing `checkoutAction`.

The paid screen (`till-paid.tsx`) shows the change, then Print / Email / No
receipt; with a repair on the bill the big button is Hand over device
(`markPickedUpAction`), otherwise New sale.

Rules worth knowing:

- A deposit is held as store credit until a bill uses it, so the till only
  offers store credit *beyond* the deposit already taken off.
- Cash with the drawer closed is allowed, with a note and an Open drawer button.
- The pickup list is scoped to the branch on screen, like the Repairs board.

## Not changed

No schema or migration changes. Server-side the only additions are reads (the
open drawer in the app layout, ready repairs and quotes on `/pos`).
