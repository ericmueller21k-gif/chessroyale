# Brief: the top Back button goes one screen back, everywhere (Eric, Dec 21)

Fresh helper. Opus, effort high (navigation logic shared by every screen; a standing rule). Targeted lane. New branch
`claude/back-one-step` from main. `notes/briefs/rules-common.md` holds.

Eric, Dec 21 (a phone screenshot of the shop: the Crates tab with a crate open, its inner "‹ Crates" button below): "This back button
should always go one screen back, right now it goes back to homepage." The button is the top bar's `BackButton`
(`components/FrontDoor.tsx:313`, `ShopScreen`'s `onBack`, Shop.tsx:74), used on about 18 screens.

Rule (make it true on every screen with the top Back, not only the shop):
- Back goes to the screen you were on just before, the same as the phone's back gesture (the app already keeps every page as a step in the
  history, Dec 3: home-layout.spec.ts:763). An inner view opened inside a screen (a crate opened from the Crates list, an item's or a
  boss's page, a sub-page) is a screen: Back closes it first (in the shop: back to the Crates list, like "‹ Crates").
- Tabs in one screen (Shop / Crates / Locker) are not steps: switching tabs and pressing Back leaves the screen to where you came from.
- Opened straight from a link or a reload (no earlier step in the app): Back goes to the screen's natural parent (home for top-level
  screens), never off the site.
- Leaving Chess Town still asks first (docs/rules/eric.md); every existing guard keeps passing.

Do: find how each top Back is wired today (many call a fixed "go home"); route them through one helper that does the above, reusing the
history steps that exist. Add Eric's rule to docs/rules/eric.md with its guard: one e2e check in an existing spec (shop: home → Shop →
Crates → open a crate → Back shows the Crates list → Back is home; and one other screen reached from a non-home screen, e.g. Profile →
Settings → Back is Profile). The decision note (Eric's words, the tabs call) under 120 words. No layout change (no key-size sheet).

Prove: typecheck, touched unit tests, the touched e2e locally (1-3), `node scripts/impact.mjs --diff`. Push; PR body to
`notes/pr-body-back-one-step.md` on claude/director-notes (list every screen whose Back changed). Wait for CI green; report to the
director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About an hour.
