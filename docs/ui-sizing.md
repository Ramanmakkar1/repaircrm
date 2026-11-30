# Sizing: desktop first, fingers when there is a finger

November 2026. The app looked "zoomed in" on a laptop. Easy mode (the default)
lifted every button and field to 48px and many screens hard-coded counter-tablet
sizes (`h-12`–`h-20`, `text-lg`–`text-4xl`, 64–112px icon squares). This is the
system every screen now follows.

## The rule

| Thing | With a mouse / trackpad | On a touch screen (`pointer: coarse`) |
|---|---|---|
| Buttons, inputs, selects, segmented tabs | 40px (`h-10`), `rounded-lg`, 14px | 44–48px (Easy mode's floor in `globals.css`) |
| Search boxes | 44px (`h-11`) | 48px |
| A screen's one finishing action (Next, Start repair, Save) | 48px max | 48–56px |
| The till's Pay / Take cash / Hand over | 56px (`h-14`) | 56px |
| Cards | `rounded-xl`, `p-4` (or `px-4 py-3.5`) | same |
| Card / row titles | 15px semibold | same |
| Body / secondary | 14px / 12.5–13px muted | same |
| Headline figures | ≤ 28px (Reports tiles 28/22px) | same |
| Icon chips | `size-8`–`size-10`, `rounded-lg`, 16–20px icon | same |
| List avatars / device & product photos | 44px / 56–64px (photos stay photos) | same |

- Easy mode's 48px floor and 16px fields live in `app/globals.css` under
  `@media (pointer: coarse)`. A mouse never gets them.
- When something must stay finger-sized on a tablet, write
  `h-10 pointer-coarse:h-12`, never a bare `h-12`.
- `Button` sizes: `default` 40px; `lg` and `xl` are 40px with a mouse and
  44 / 48px under a finger (`components/ui/button.tsx`).
- Phones (`< sm`) keep their stacked tiles; the system above is for `sm` up.

## The frame

- **Sidebar** (`components/shell/app-sidebar.tsx`): from `xl` (1280px) a 240px
  dark sidebar — shop name at the top, each place an icon and its name on a
  40px row, the branch switcher, Settings and who is signed in at the foot.
  On a tablet (`md`–`xl`) it folds to the 104px icon-over-name rail; on a phone
  it is the bottom tab bar.
- **Top bar** (`workspace-controls.tsx`): search, New repair (the one filled
  button), Ask, bell, account. From `xl` the shop name and branch move into the
  sidebar.
- **Tabs** (`components/ui/filter-tabs.tsx`): 40px plain-text pills, the chosen
  one filled dark (the same as the till's Products / Ready for pickup tabs).
- **List cards** (`components/ui/record-card.tsx`): ~76px rows — 44px avatar or
  56px photo, 15px title, 13px subtitle, 12px meta chips.
