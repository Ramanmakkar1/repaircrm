# Repairs helper design

The app serves busy repair counters under normal shop lighting. White surfaces, clear black primary actions, the blue-accented husky mechanic mascot, picture tiles and touch-sized controls keep the next task easy to find. Counter is Home in both display modes; Shop overview remains a separate destination.

## The signed-in app

These are the values in `app/globals.css` today; the code is the source of truth and this section follows it.

- **Two neutral layers.** The canvas and every panel are white (`--background`, `--surface` = `#ffffff`); the rail is a cool grey a step off it (`--rail-bg` `#f6f7f9`). Hairlines (`--border` `#e3e8ee`, `--border-strong` `#cfd7e3`) separate things; shadows are only for what floats (menus, dialogs, the Ask dock). Dark mode has the same two layers.
- **One black thing per screen.** `--accent` is `#111111` with white text: the single primary button (and the choice made in a form, like a pickup day). What is *selected* is quiet instead: the active rail row, tab and segment use `--rail-active` / `bg-selected` (`#e2e6ec`) with strong ink, plus `aria-current`.
- **Lists are rows, not cards.** `RecordGrid` is one panel with a hairline between full-width rows; `RecordCard` is a row. From 768px of *list* width (a container query, so a list in a side column stacks) its parts are columns: who or what, detail, status, facts, then the amount right-aligned in tabular figures, then any action. Narrower, they stack under the title. Pass `null` for an empty cell and leave the prop out when the list has no such column. Leave out a picture that would be the same on every row.
- **Late is said, not drawn.** Overdue is red words and a small red pill in its column, never a red box round the row.
- **No card inside a card.** Record headers sit straight on the page. Inside a panel use a hairline, spacing and type weight. Menus of places (Settings, More tools) are `NavGroup` / `NavRow`: a plain heading and one panel of rows. The big picture boxes on Home, POS and the stock groups stay boxes: they are things you pick.
- **Headers say something.** A page's line under the title is there only when it adds a fact or an instruction ("10 open · 2 ready · 8 late"), not to restate the title. A report with nothing in it is an empty state with a next step, not a chart of zeros.
- **One blue, the brand's.** `--brand` `#1b46b4`: small links and icons (`--accent-soft-foreground`, 7.3:1 on `--accent-soft`), focus rings, progress lines, the active phone tab (`--brand-ink`, `#8fb0ff` in dark) and the flat band at the top of the phone Home. Never a button in the app.
- **Type.** Archivo, the brand face, for everything (`--font-sans`), with the device's own face behind it. Figures that line up use `.rf-num` or a table (tabular figures).
- **Icons.** Lucide only, one weight, set once in `globals.css`. An icon stands plain beside its words: no tinted square round it. 20px in rows and buttons, 24px in the phone's bars, 28px in an empty state.
- **It moves like an app.** On a phone a deeper screen slides in, Back slides out, and the tabs switch in place while the bars stay still (`components/shell/app-motion.tsx`, `rf-screen-*` in `globals.css`); pulling down refreshes the installed app. No slide from 768px or with reduced motion.
- **The phone is an app.** White surfaces on a soft cool grey (`#f2f4f7`); a top bar of plain icons with the shop's name and branch, or a chevron and the name of where Back goes; a tab bar whose current tab is a filled icon with brand-blue words. Home opens on the blue band: the greeting and today's money (owner and front desk only), then New repair and New sale, Needs you as a list, and the picture boxes. In the app shell the phone's own status bar takes the colour of whatever is at the top (`components/native/top-bar.ts`). Tablet and desktop stay white beside the grey rail.
- **A phone's first screen is content.** The title and its button share one row (the button says one word there: Add, New, Book), then search, then the views, and the rows start under them. Related screens fold into one "..." beside it. A record's other actions are one panel of icon-over-word tiles, four at most and More, the same on every record. The next step is one solid black button resting on the tab bar; it never covers what is above it, messages rise over it, and with the keyboard up the tab bar steps aside for it.
- **Say it once.** No "Normal priority", no "$450.00" over "$450.00 due", no helper line that repeats the title, no lone dash: a missing value is words ("Not set", "None yet"). Ages are words too ("3 months ago", never "3mo"). A report with nothing in it is one line, not an empty chart box.
- **Progress is one line.** Steps of a flow and the states of a repair are segments of one thin blue line with a name under each (`components/ui/step-line.tsx`). A phone shows the repair's status in large words, "Step 5 of 6" and the line; "Change" opens every status in a sheet.
- **Text.** `--foreground` `#111214`; `--muted-foreground` `#565a60` (6.6:1 on white); `--faint-foreground` `#62676f` (5.7:1). Danger text `--destructive` `#b91c1c` (6.5:1 on white, 5.3:1 on its soft tint).
- **Status** keeps six hues (new blue, in-progress amber, waiting violet, ready teal, resolved green, overdue red). Each pill is a tint with a darker same-hue word and a dot, and every word is at least 4.5:1 on its tint in light and dark mode. Status always shows its word.
- **Shape.** Radii 6px (controls), 8px (cards, tables), 12px (dialogs, picture tiles); `rounded-full` only for avatars, dots and count bubbles.
- **Two densities, one palette.** Easy mode (the default) follows `docs/touch-style-guide.md`: 48px targets on touch, picture tiles, roomy rows instead of dense tables. Full view is the dense mode: tables with column heads and bulk actions, and 44px targets on touch screens. Both share one navigation: a tab bar on a phone, a labelled rail from 768px and a 240px sidebar from 1280px, with the branch and the staff switch as one block at its foot.
- **Pictures** come from `public/images/{home,products,catalog}`: plain studio photos on white, one family for Home, device pickers, repairs, check-in, stock and POS, and no two boxes on one screen share a picture (`tests/hub-pictures.test.ts`). `.rf-photo-frame` softens the white in dark. An empty screen gets a plain icon, not a picture.

## The public website

The look comes from the shop itself, not from software marketing.

- **Bench-mat blue** `#1b46b4` (`--mat`): the closing band as flat, solid colour, links, and the mat in every photograph. White on it is 8:1.
- **Claim-tag yellow** `#f8cf3b` (`--tag`): only the claim tag and the button that starts a shop. Never decoration.
- **Ink** `#10151f`, white, and one cool grey `#f3f5f8`. The header is white with an ink button, the footer is ink.
- **Type.** Archivo for everything, a sign and label face. Headlines use weight 750 at 108% width. One family, no second display font.
- **Photographs of the bench.** One set in one light (`public/marketing/photos`, listed in `components/landing/media.ts` as `PHOTOS`): white counter, blue mat, yellow tag, hands and no faces, no brands, no readable words. They were made with an image generator, so never caption one as a real shop, customer or member of staff. A new one uses the same art direction. The tablet in the hero shows the real Home screen.
- **Screens are real.** Captures of the demo shop (`public/marketing/screens` for the tablet, `public/marketing/phone` for the phone), one at a time. Re-capture them when a screen changes, and move them to a new folder name because `/marketing/*` is cached for a year.
- **One idea to a section.** A short headline, one or two sentences, one picture, one link. White space does the separating; white and the cool grey alternate.
- **Signature.** The home page follows one repair from check-in to pickup. Its yellow claim tag is the control: its tick list picks the step, and that step's screen is beside it.
- **Lists of pages are rows, not card grids.** Page tops are a headline on the left and the explanation on the right.

Not used: gradients, glows, glass, floating or 3D objects, small capital labels above headings, numbered section labels, icon-in-a-box card grids, invented numbers, reviews or logos. Competitor prices come from `components/marketing/content/compare.ts` and carry the date they were checked.

Sign-in and customer portal pages share the font and the blue. Inside the phone and desktop apps, sign-in drops the website's menu and footer (`PublicSite inApp`).
