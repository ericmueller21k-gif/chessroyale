# The walkthrough comes first: Daily Quests waits for it (Eric, Dec 8)

Eric's still: a fresh guest's first-time walkthrough and the Daily Quests pop-up opened together, the walkthrough's spotlight cutting
through the quests box, and the page looking scrolled sideways. Eric: "It just should take priority."

**What changed**
- Home knows the walkthrough is due from its first draw (`walkthroughDue` in Walkthrough.tsx), so `tourUp` is never late.
- `useQuests(on, busy, manual, wait)`: the quests' one auto-open decision waits until the walkthrough closes, then opens if still due, in
  the same visit. The cause: a game that moved a quest opened the pop-up with no check of the walkthrough (only the day's first-visit rule had one).
  That rule's own check of the walkthrough's flag is gone, since the wait covers it.
- The walkthrough never opens over a pop-up already up (Daily Quests or the Cup opened by a tap or a link: `held`); it shows once that closes.
- Home's account notices (a moderator's note, points back, a chargeback) wait under the walkthrough too, so every pop-up follows one rule.
- **Sideways scroll:** not reproducible in the page at 1920 × 1080, 2000 × 1090 or Eric's window's real size (about 2440 × 1300 CSS px,
  from the walkthrough's 520 px box in the still), with chat on and real scrollbars: `scrollLeft` 0 and nothing past either edge on every
  slide and with the quests up. In the still the fixed overlays are centered about 20 px left of the screen's middle and there's no
  scrollbar, so the browser window itself ran past the screen's left edge. The new check guards the page side.

**Player-visible:** on home, a pop-up that opens by itself never shows over the walkthrough; Daily Quests opens right after it closes.

**Checks** (targeted lane: home logic). Added: `e2e/walkthrough.spec.ts`, "Eric's window, 2000 × 1090 …" (desktop): the walkthrough
alone, no quests until OK, `scrollLeft` 0 and nothing past the window's edges on all 13 slides, then the quests open by themselves.
It fails on main (both open). Changed or removed: none. Ran locally: that check, the walkthrough's slides/replay/`?tour=1`, quests' first-visit
and first-games tests, and the welcome-crate spec (phone and desktop); typecheck; `quests-gap.test.ts`.

**Stills** (`reports/screenshots/tour-quests/`): the key-sizes sheet of the first slide, and the walkthrough alone at 2000 × 1090.
Seen in the sheet, not changed here: at the tablet's 768 × 1024 the PLAY spot sits slightly off the button (a pre-existing glide or measure).

Decision: `docs/decisions/2026-12-09-walkthrough-first.md`; `docs/areas/hub.md` updated.
