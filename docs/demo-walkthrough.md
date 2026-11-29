# Landing demo: "One repair, start to finish"

`/demo` (the hero's "Try live demo") walks a visitor through one customer's repair inside a mock iPad, with the customer's phone popping in when the story needs it. It is browser-only: no login, no API calls, no database writes.

## Why it looks the way it does

The previous demo dropped first-time visitors onto a dense copy of the real Counter, with a guide that described pages instead of saying what to do. This version:

- **Teaches the workflow, not the screens.** The mock UI is purpose-built and calmer than the product, but every step mirrors the real flow:
  - check in (Customer → Device → Problem)
  - text the estimate
  - the customer approves on the portal
  - **Start repair**: the part comes off stock
  - **Mark ready for pickup**: the pickup text goes out
  - **Take payment**, then **Hand over to customer**
- **One vocabulary everywhere.** The guide map, the repair's status track, the activity feed and the recap all use the same five words: **Checked in → Approved → Repairing → Ready → Collected**. Real status names (New / In Progress / Ready for Pickup / Resolved) stay in the data.
- **Tap-along, never stuck.** The guide names the exact button. The button is ringed and a bubble points at it. Wrong taps are blocked with a nudge. **Do it for me** plays the remaining taps with a ghost finger. Steps advance on their own, with no Next button.
- **Specific, not vague.** Each finished step adds a one-line "what happened" and a "How the real app does it" note. Those notes list real capabilities only: SMS/email fallback, signatures, deposits, Stripe/Square terminals, stock moving with parts, and technician privacy.

## Files

| Path | What it is |
|---|---|
| `lib/demo-story.ts` | Pure engine: per-shop presets, reducer, story steps/beats, extras, `fastForward` |
| `components/demo/demo-experience.tsx` | Page shell: top bar, stage, autoplay, step settle/advance, restore, shop switch |
| `components/demo/coach.tsx` | Coach marks: target props, click guard, bubble + ghost finger |
| `components/demo/story-guide.tsx` | Guide rail (≥1024px) and bottom bar (<1024px) |
| `components/demo/customer-phone.tsx` | Phone frame, Messages, portal quote page, notification banner |
| `components/demo/device-frames.tsx` | iPad frame |
| `components/demo/mock-app/*` | The mock app's screens and sheets |
| `components/demo/demo.css` | Scoped tokens, sizing, keyframes, reduced motion |
| `tests/demo-story.test.ts` | Engine, extras, fuzzing, and "every tap is on screen" render checks |

**Editing a step:** change its beat in `getCoreSteps` / `getExtraStories`. The `label` is the exact button text, and `hint` uses `{label}`. The render test fails if the button with that text and `data-coach` isn't on screen when the beat is due.

## Pattern: Coach mark (landing scope)

**Problem:** first-time visitors don't know where to tap in an unfamiliar UI, and paragraph descriptions don't help.

| Part | Spec |
|---|---|
| Target | Any control with `{...coach("id")}`. While it's the current tap it gets `data-coach-active`. CSS draws a 2px `--lp-coach-ring` outline (3px offset) and a soft pulse on the element itself, so it follows sheets and animations without measuring. Don't put an `overflow: hidden` ancestor between a target and its padded scroll area. |
| Bubble | `--lp-bubble-bg` / `--lp-bubble-fg` (inverts in dark mode). Text is "Tap **label**". It sits below the target, or above if there isn't room, and is clamped inside the device screen. The outer element positions it and the inner element animates, because an animation's transform would replace the centring translate. Hidden below 640px, where the bottom bar already says what to tap. |
| Guard | Capture-phase click handler on each device screen. A tap on a control that isn't the target is cancelled, and the bubble and guide card shake. Taps on empty space pass through. |
| Ghost finger | Shown during **Do it for me**: it lands on the target about 600ms before the action fires. Hidden with reduced motion. |

| State | Visual | Behaviour |
|---|---|---|
| Pending | Ring + pulse | Waits for the tap |
| Nudged | Bubble and guide card shake (420ms) | Wrong control tapped; nothing happens |
| Done | Guide card turns green with the "what happened" line | Next step appears after about 1.3s |
| Stuck | **Do it for me** turns primary and pulses | The target isn't on screen 900ms after it was due |

**Accessibility:**
- There is one `aria-live="polite"` region announcing the current instruction.
- The bubble is `aria-hidden`, because it duplicates the guide.
- Focus moves to the target only for keyboard users, using `preventScroll`.
- Below 1024px, the iPad behind the phone overlay is `inert`.
- Reduced motion removes the pulse, shake, slide and ghost finger.

## Pattern: Device frame

| Variant | Where | Sizing |
|---|---|---|
| iPad, landscape | ≥1024px | Screen height `clamp(440px, 100dvh − 132px, 760px)`, up to square when width is the limit |
| iPad, tall | 640–1023px | Fills the available height, up to 1.34× its width |
| iPad, portrait | <640px | Fills the available height, up to 1.9× its width |
| Phone | Desktop: beside the iPad, over its right column. Below 1024px: centred over the iPad with a scrim | `min(262px, 78vw)` × `min(540px, …)` |

- Both frames share `--lp-bezel` and `--lp-bezel-border`.
- The mock app lays out with container queries on `.demo-app` (`@[640px]/app:` …), so it responds to the iPad's width, not the viewport's.

## Analytics hook

The page dispatches `window` `CustomEvent("rh-demo-event")`. Each event's `detail` is one of:
- `shop_picked`
- `step_done` (`via: "tap" | "auto"`)
- `story_finished`
- `extra_started` / `extra_done`
- `skipped_to_explore`
- `cta_clicked`

Nothing listens yet. It's there so drop-off can be measured later.
