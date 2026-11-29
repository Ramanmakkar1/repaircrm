# 5-minute shop drill — 29 Nov 2026

A real run of the counter loop on the seeded demo shop, desktop (1024px) and phone (375px), with nothing added but polish. Every snag felt along the way is listed: fixed ones first, then the ones left for a decision.

**The loop:** customer checks in on the shop's check-in page (`/checkin/demo`) → repair #1017 appears on the board → switch to the technician with a six-digit PIN (`/staff-switch`) → Start → order/receive the part → bench note → Mark ready → switch back to the owner → add the charge → Make invoice → take cash → hand over → customer opens the portal from the emailed link.

## Fixed in this pass

| Where | What it felt like | Fix |
| --- | --- | --- |
| Check-in, every step | A red "Tap the kind of device…" / "Please give us your name." stayed on screen after the customer had fixed it. | Problems disappear as soon as they're fixed; new ones still wait for Next (`app/checkin/[slug]/checkin-form.tsx`). |
| Every centred dialog | Opened half its size up and to the left, then snapped into place (the open animation moved it twice under Tailwind 4). | Keyframes scale only (`app/globals.css`, `rf-dialog-in/out`). |
| Staff switch | After tapping your name, you still had to tap the PIN box. | The PIN box takes the cursor as soon as a name is chosen (`switch-form.tsx`). |
| Repair → Add note / Message customer | The cursor went into the note box, but the page jumped back to the top so the box was off-screen. | Those two tiles keep the scroll position, so the focused box scrolls into view (`job-quick-actions.tsx`). |
| Note box | No keyboard way to post a note. | Ctrl+Enter (⌘+Enter on Mac) posts; Enter is still a new line (`update-composer.tsx`). Toast says "Note added." for internal notes. |
| Parts → Mark Received | "Part received — stock updated" for a one-off part that isn't in stock at all. | Says "stock updated" only for a catalogue part (`parts-card.tsx`). |
| Mark ready dialog | "No message will be sent: messaging is not switched on yet, so nothing would be sent." | "No message will be sent: texts and emails are not switched on yet." (`job-screen-logic.ts`). |
| Add charge | A blank (or "abc") price silently saved a **$0.00** line. | "Enter a price. Type 0 if this line is free." / "Enter the price as a number, like 189.00." — checked in the dialog, server untouched (`charge-dialog.tsx`, `charge-price.ts`, test added). |
| Make invoice dialog | Opened with the cursor on **Cancel**, so Enter backed out. | Opens on "Create & take payment" (`ticket-actions.tsx`). |
| Cash payment | The change due vanished with the dialog. | Toast reads "Paid in full. Give $62.50 change." (`payment-dialog.tsx`). |
| Customer portal home | "All caught up" said three times; "Start a repair request" and "New repair request" both on screen. | One caught-up message; the second button hides while the caught-up card already offers it (`app/portal/home/page.tsx`). |

| Repair page → More | Escape hid the panel and dropped the cursor onto the page. | Focus goes back to More (`more-actions.tsx`). |
| Sign-in page | Had to click into the email box. | It takes the cursor on arrival on a computer; phones don't pop the keyboard (`(auth)/form-parts.tsx`). |
| Public check-in / portal repair request | A length rule without its own message could show zod's English ("Too big: expected string…") to a customer. | Plain sentences via `lib/form-errors.ts`. |
| New invoice, brand-new shop | The bill panel said "Tap a picture to add it." with no pictures to tap. | "Add a one-off item to start." (`bill/panel.tsx`). |

## Printing in Dark mode

Checked tickets, invoices, receipts, labels, estimates, statements, purchase orders, drawer counts and the portal invoice, Letter and A4, background graphics on and off, with the app's Dark setting and with Auto on a dark system.

- **Dark setting printed a near-black frame round every page and clipped the right edge** (Chrome paints the page margin dark under `color-scheme: dark`). Print now always uses the light scheme (`app/globals.css`, last block). Toasts are hidden on paper.
- Sheets were ~5px wider than the paper (the wordmark's letter-spacing); clipped.
- Grey labels and addresses were 3.3:1 and 6.7:1 on paper; now 7.9:1 and 10.2:1. No text under 7:1 on any sheet.
- Long words/URLs no longer squash columns; the claim check moves to page 2 together with its scissors line.
- Receipt: `@page { size: 80mm auto }` was invalid and silently ignored, so the slip stretched across a whole page. Now an 80mm column (centred on Letter/A4, fills an 80mm roll).
- Labels: a long category no longer pushes the barcode off; roll labels no longer feed a blank label at the end.
- Left: shelf-label barcodes print at about half height (needs a label redesign); the printed QR sign's URL is 5.5:1 grey; the invoice pay link prints `APP_URL`, which is 3020 locally.

## Empty screens and error messages

Signed up a brand-new shop and opened every list. Each empty page now has one welcome and one obvious button — **Check in your first repair**, **Add your first customer** (+ quiet "Import customers from a spreadsheet"), **Add your first part** (+ "Import it"), **Create your first invoice**, **Write your first estimate**, **Add your first enquiry** — and the header's add button turns to an outline so there's one primary. A search that finds nothing says so ("No customers match “x”" + Clear search) instead of the welcome. Invoices' tabs answer per tab ("Nobody owes you money", "No draft invoices").

Errors: `lib/form-errors.ts` keeps every message we wrote on purpose and swaps zod's defaults, Prisma codes and raw `error.message` for a sentence that says what to do. Examples: duplicate SKU → "Another product already uses this SKU. Type a different one."; wrong password when setting a PIN → "That password didn’t match…" (it used to say "Enter your current password."); quantity 0 → "Enter a quantity of 1 or more."; bad email → "Enter a full email address, like name@example.com, or leave it blank."

Left: phone numbers accept letters, and field errors stay up until the next save. (The silent $0 prices and 0% tax rates are fixed — see "Follow-ups" below.)

## Keyboard and counter speed

- Escape now puts the cursor back on whatever opened the dialog or panel (it fell to the page body almost everywhere), one layer at a time; the Repairs board panel also clears `?open=` and keeps the scroll.
- Search (Ctrl K — the hint said ⌘K on Windows): a scanner's Enter waits for results and opens the top match instead of doing nothing or opening the previous search's result. Escape returns to the Search button.
- Register: the scan box takes the cursor on a computer; a scan while a button has focus adds the item instead of pressing that button (it used to bump a quantity); serials and work-order numbers typed in the scan box are looked up like a camera scan.
- Customer picker on New repair / invoice / estimate: Enter picks the top match (or starts a new customer) and never submits the half-filled form.
- A scanner's Enter in a SKU, UPC, supplier-code or serial box no longer saves a half-finished product or repair.

## Follow-ups decided after the drill (same day)

- **Start now hands the repair to whoever starts it**, when they're a technician or owner and nobody has it. Front desk pressing Start leaves it unassigned; a repair that already has someone is never taken from them; a note on a repair already In Progress isn't a start. The save only claims it while it's still nobody's, so two people pressing Start at once can't both get it, and only the one who did sees "Started. It's yours now." and "Taken by …" on the timeline (`app/(app)/tickets/actions.ts`, `claimsOnStart` in `job-screen-logic.ts`, tests in `tests/start-claims-repair.test.ts`).
- **No more silent $0 prices or 0% tax rates.** `lib/number-input.ts` checks the whole box as typed before anything is read, so a blank, "abc" or "12abc" is refused instead of becoming $0 or $12. Products (full form and quick add, which the assistant also uses) need a price — 0 for a free item; cost may stay blank. Setup's starter items are all checked before any is saved. Setup and Settings tax rates refuse "abc" and "8,25" (blank still means no tax); a named tax rate must be typed; the default labour rate refuses "abc". Tests: `tests/number-input.test.ts`, `tests/inventory-quick-add.test.ts`, `tests/setup-typed-numbers.test.ts`.
- **"Mark ready · Call" on a computer** now reads "Mark ready · Copy number": it copies the number (inside the click, so Safari allows it) and says "Marked ready. Number copied: …". Phones, tablets and the app keep tap-to-call (`canPlaceCalls` in `lib/native/capacitor.ts`). The other Call buttons are unchanged, so shops with a phone app on the PC keep click-to-dial.

**Saved for the Inventory + POS pass:**
- **Technician "take a part from the shelf".** Today "Add part" only orders and receives. Tech part usage must not create customer charges until that pass decides who sees prices.
- **Shelf-label barcodes print at about half height.** Not just CSS: full height pushes the name off the 1.2in label. Print one and scan it with the shop's scanner first; if it scans, it can wait.

## Seen, not changed (needs a decision)

- **Owner billing is two taps:** the big "Add a charge" button goes to the Charges card, where a second "Add charge" opens the form. Opening the form directly would need the dialog to open from the link.
- **Phone numbers typed on the check-in page show as raw digits** (5125550199) everywhere after; there's no shared phone formatter yet.
- **Staff switch doesn't show who is at the counter now.**
- **Setup, step 4:** its error toast showed faint at the bottom of the screen, and the stepper's "Your team · Later" chip looks disabled.
- **Escape in a dialog throws away what was typed** — there's no "discard changes?" prompt anywhere in the app; adding one would be a new feature.
- **Local setup only:** sign-in links in emails and the post-logout redirect use `APP_URL` (port 3020), so on another port they point at the wrong place. Production is unaffected.

## How it was tested

Seed logins from `prisma/seed.ts`; counter PINs set for the technician and the owner through Settings → Your profile. Each person had their own browser host (`drill.localhost:3026` for staff, `kiosk.localhost:3026` for the customer) so their sign-ins didn't mix. Portal sign-in link taken from the dev server's email log.
