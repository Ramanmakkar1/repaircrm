# Repairs helper design

The app serves busy repair counters under normal shop lighting. White cards on a soft grey, one clear blue primary action, the husky mechanic mascot, picture tiles and touch-sized controls keep the next task easy to find. Counter is Home in both display modes; Shop overview remains a separate destination.

## The signed-in app

These are the values in `app/globals.css` today; the code is the source of truth and this section follows it.

- **White on soft grey.** Inside the app the canvas is a cool grey (`#f2f4f7`) and the rail, the top bar, panels and cards are white on it, at every size. Hairlines (`--border` `#e3e8ee`, `--border-strong` `#cfd7e3`) edge them; picture boxes carry the smallest shadow and lift a little under the mouse. Larger shadows are only for what floats. Dark mode has the same layers.
- **One blue button per screen.** `--accent` is the brand blue `#1b46b4` with white text (`#3564dc` in dark, 5.2:1): the single primary button, and the choice made in a form. The website's Start free is the same blue. A second action is a white outlined button; a repeated one on a card (Start, Resume) is the `soft` tint, so a board of twenty cards has no twenty borders. What is *selected* is quiet: a pale blue tint (`--rail-active` `#e4ebfa`) with strong ink, plus `aria-current`.
- **Lists are rows, not cards.** `RecordGrid` is one panel with a hairline between full-width rows; `RecordCard` is a row. From 768px of *list* width (a container query, so a list in a side column stacks) its parts are columns: who or what, detail, status, facts, then the amount right-aligned in tabular figures, then any action. Narrower, they stack under the title. Pass `null` for an empty cell and leave the prop out when the list has no such column. Leave out a picture that would be the same on every row.
- **Late is said, not drawn.** Overdue is red words and a small red pill in its column, never a red box round the row.
- **No card inside a card.** From `sm` the top of a record (repair, customer, product) is one white panel: who or what, its buttons, and where it stands; on a phone the parts sit on the page. A bill is one panel, its totals closing the lines (`LineList totals`). Inside a panel use a hairline, spacing and type weight. Menus of places (Settings, More) are `NavGroup` / `NavRow`: one panel of rows on a phone, a grid of cards from `sm`. The big picture boxes on Home, POS and the stock groups stay boxes: they are things you pick.
- **Headers say something.** A page's line under the title is there only when it adds a fact or an instruction ("10 open · 2 ready · 8 late"), not to restate the title. A report with nothing in it is an empty state with a next step, not a chart of zeros.
- **One blue, the brand's.** `--brand` `#1b46b4`: small links and icons (`--accent-soft-foreground`, 7.3:1 on `--accent-soft`), focus rings, progress lines, the active phone tab (`--brand-ink`, `#8fb0ff` in dark) and the flat band at the top of the phone Home.
- **Type.** Archivo, the brand face, for everything (`--font-sans`), with the device's own face behind it. Figures that line up use `.rf-num` or a table (tabular figures).
- **Home opens on the brand.** The greeting, New repair and New sale, and today's money sit on one blue panel from 768px, and on the blue band on a phone. On it the primary button turns white.
- **Icons.** Lucide only, one weight, set once in `globals.css`. In rows of data and in buttons an icon stands plain beside its words. It gets a soft blue tile only where it stands for a place or a figure: menu cards, report figures, and the circle of an empty state. 20px in rows and buttons, 24px in the phone's bars, 28px in an empty state.
- **People are tinted.** Initials sit on one of five soft tints chosen from the name (`personTint`), so the same person looks the same everywhere. The tint has no meaning, and red is not one of them.
- **It moves like an app.** On a phone a deeper screen slides in, Back slides out, and the tabs switch in place while the bars stay still (`components/shell/app-motion.tsx`, `rf-screen-*` in `globals.css`); pulling down refreshes the installed app. No slide from 768px or with reduced motion.
- **The phone is an app.** White surfaces on a soft cool grey (`#f2f4f7`); a top bar of plain icons with the shop's name and branch, or a chevron and the name of where Back goes; a tab bar whose current tab is a filled icon with brand-blue words. Home opens on the blue band: the greeting and today's money (owner and front desk only), then New repair and New sale, Needs you as a list, and the picture boxes. In the app shell the phone's own status bar takes the colour of whatever is at the top (`components/native/top-bar.ts`). Tablet and desktop use the same grey with a white rail.
- **A phone's first screen is content.** The title and its button share one row (the button says one word there: Add, New, Book), then search, then the views, and the rows start under them. Related screens fold into one "..." beside it. A record's other actions are one panel of icon-over-word tiles, four at most and More, the same on every record. The next step is one solid black button resting on the tab bar; it never covers what is above it, messages rise over it, and with the keyboard up the tab bar steps aside for it.
- **Say it once.** No "Normal priority", no "$450.00" over "$450.00 due", no helper line that repeats the title, no lone dash: a missing value is words ("Not set", "None yet"). Ages are words too ("3 months ago", never "3mo"). A report with nothing in it is one line, not an empty chart box.
- **Progress is one line.** Steps of a flow and the states of a repair are segments of one thin blue line with a name under each (`components/ui/step-line.tsx`). A phone shows the repair's status in large words, "Step 5 of 6" and the line; "Change" opens every status in a sheet.
- **Text.** `--foreground` `#111214`; `--muted-foreground` `#565a60` (6.6:1 on white); `--faint-foreground` `#62676f` (5.7:1). Danger text `--destructive` `#b91c1c` (6.5:1 on white, 5.3:1 on its soft tint).
- **Status** keeps six hues (new blue, in-progress amber, waiting violet, ready teal, resolved green, overdue red). Each pill is a tint with a darker same-hue word and a dot, and every word is at least 4.5:1 on its tint in light and dark mode. Status always shows its word.
- **Shape.** Radii 10px (controls), 12px (cards, tables), 14px (picture boxes), 16px (dialogs and Home's top panel); `rounded-full` only for avatars, dots and count bubbles.
- **Two densities, one palette.** Easy mode (the default) follows `docs/touch-style-guide.md`: 48px targets on touch, picture tiles, roomy rows instead of dense tables. Full view is the dense mode: tables with column heads and bulk actions, and 44px targets on touch screens. Both share one navigation: a tab bar on a phone, a labelled rail from 768px and a 240px sidebar from 1280px, with the branch and the staff switch as one block at its foot.
- **Home's boxes carry icons, not pictures.** One line icon in one pale blue square each; mixed studio photos clashed. "Needs you" runs the full width above them.
- **Pictures** come from `public/images/{home,products,catalog}`: plain studio photos on white, one family for device pickers, repairs, check-in, stock and POS, and no two boxes on one screen share a picture (`tests/hub-pictures.test.ts`). `.rf-photo-frame` softens the white in dark. An empty screen gets an icon on a soft blue circle, not a picture.

## The public website

The look comes from the shop itself, not from software marketing.

- **Bench-mat blue** `#1b46b4` (`--mat`): the closing band as flat, solid colour, links, and the mat in every photograph. White on it is 8:1.
- **Claim-tag yellow** `#f8cf3b` (`--tag`): the claim tag, and the button that starts a shop where it sits on blue. On white that button is the mat blue, like every other primary button. Never decoration.
- **Ink** `#10151f`, white, and one cool grey `#f3f5f8`. The header is white with an ink button, the footer is ink.
- **Type.** Archivo for everything, a sign and label face. Headlines use weight 750 at 108% width. One family, no second display font.
- **Photographs of the bench.** One set in one light (`public/marketing/photos`, listed in `components/landing/media.ts` as `PHOTOS`): white counter, blue mat, yellow tag, hands and no faces, no brands, no readable words. They were made with an image generator, so never caption one as a real shop, customer or member of staff. A new one uses the same art direction. The tablet in the hero shows the real Home screen.
- **Screens are real.** Captures of the demo shop (`public/marketing/app`), one at a time. Re-capture them when a screen changes, and move them to a new folder name because `/marketing/*` is cached for a year.
- **One idea to a section.** A short headline, one or two sentences, one picture, one link. White space does the separating; white and the cool grey alternate.
- **Signature.** The home page follows one repair from check-in to pickup. Its yellow claim tag is the control: its tick list picks the step, and that step's screen is beside it.
- **Lists of pages are rows, not card grids.** Page tops are a headline on the left and the explanation on the right.

Not used: gradients, glows, glass, floating or 3D objects, small capital labels above headings, numbered section labels, icon-in-a-box card grids, invented numbers, reviews or logos. Competitor prices come from `components/marketing/content/compare.ts` and carry the date they were checked.

Sign-in and customer portal pages share the font and the blue. Inside the phone and desktop apps, sign-in drops the website's menu and footer (`PublicSite inApp`).

## Website width

- Every website section uses `.site-wrap` (`components/landing/frame.css`): one column, one side margin. Never set a page width or `px-*` gutter by hand.
- Size website things in rem. Above a 1536px window the root size grows (18px at 1920, 22px at 2560), so the page fills a big monitor instead of sitting in a strip.
- Primary buttons are blue on every website page, sign in included. Never black.
- Inner pages: `PageHero media={…}` puts a photo (`HeroPhoto`) or a real screen (`Stage`) beside the title. `Band` holds its title on the left and content on the right; use `wide` only for tables and picture walls. Alternate white and tray so two greys never touch.
- People: `public/marketing/people` is one AI-made shoot (the people do not exist). Never name them, quote them or call them customers. `.photo-panel` (`frame.css`) is the full-width photo with words on its blue wall: the home page's opening and every page's close.
- Pictures are never resized on request (`images.unoptimized` in `next.config.ts`; the resizer can jam a size for everyone). Save each file as WebP at the size it is shown, 2000px wide at most.
