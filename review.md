# Review: PR #1221, the day streak in the Quests pop-up (head defa6ba8)

**Verdict: SHIP.** 0 Must, 6 Should, 8 Nit. The track shows the right day in every state I tried, home is back to main's, and nothing shifts. The Shoulds can go in this PR or a follow-up. The one I would do first is S1: the streak goes stale when the day turns.

Scope: this round only, `git diff d79b6d6c defa6ba8`. Read-only. Line numbers are at defa6ba8.

How I checked: I read the diff, built the app and ran the local Worker with the test switches on. A Playwright probe (not committed) opened home and the pop-up at 390 × 844, 360 × 640, 320 × 568, 375 × 553 and 1440 × 900, in light and dark, with `?streak=` 0, 4, 6, 7t, 9, 13, 100t, 2s and none. It read boxes, classes and computed colors, and I looked at the stills. I did not run the e2e specs or the unit tests. On GitHub at this head, `check` and `unit` are green and the e2e shards were still running when I wrote this.

## Must

None.

## Should

**S1. The streak is stale after the day turns (08:00 UTC) until the profile is read again.** `packages/app/src/components/StreakTrack.tsx:22-25`, `:85`; `QuestsOverlay.tsx:340`; `screens/Home.tsx:1007`
The panel draws the `StreakView` that `/api/me` sent, and nothing reads the profile again when the day turns or when the pop-up opens. `refreshProfile()` runs only after an XP grant, a purchase and a few other events. No listener re-reads it when the app comes back from the background.

What a player sees: they play at 07:30 UTC, and the app stays open or comes back from memory after 08:00. The pop-up still says "Tomorrow: +200 XP" with today's bubble filled, although today is unplayed. The quests in the same pop-up are fetched again each time home shows (`quests.ts:173`), so "New quests in 23h" can sit right above a streak that says today is done. After two days in the background the panel shows a streak that has ended. It corrects itself after the next counted game or a reload.

The earlier review had this as N5, on home. It matters more here, because a player who reads "Tomorrow:" may skip the day.

Fix at the cause: the view has no day of its own, so the client can't tell it is old. The quests answer already carries the server's XP day (`a.day`). When an answer arrives for a later day than the profile was read on, call `refreshProfile()`. The simpler choice is to call it every time the pop-up opens. Add one check: a profile read "yesterday" with `today: true`, then the pop-up opened, shows "Play a game today:".

**S2. At 320 px wide the saved sentence is cut off.** `packages/app/src/styles.css:29163-29167`
"You missed yesterday, and your streak was saved." ends in "…" at 320 × 568: 27 px of it is cut ("…your streak was…"). It fits at 360 px with 18 px to spare on each side, and at 375 and 390. This is the one line a player needs whole, and "nothing hidden" applies. A smaller font for this line on a narrow card (the card is already a size container) keeps the panel's one size.

**S3. Today is hard to tell on day 7.** `packages/app/src/styles.css:29119-29129`
Today's mark is a gold border and a 3 px halo at 30% gold. Day 7's bubble is always gold, so on day 7 the border disappears into the fill and only the faint halo is left. In light mode on the cream panel it is barely visible (`?streak=6`, 360 × 640 and 390 × 844). In dark mode it reads as a dim glow. With "today is its ring alone", day 7 is the one day in seven where the ring nearly goes missing, and it is the boss crate's day. A solid ring set off by a gap would read on gold and on plain bubbles alike, for example `box-shadow: 0 0 0 2px var(--qo-row), 0 0 0 4px var(--fd-gold)`.

**S4. The new quests check misses three things its title names.** `e2e/quests.spec.ts:68-132`
- Week 2 has no round. Every state is in week 1, so "Day 8" to "Day 14" is never asserted. Add `9`: labels Day 8 to Day 14, 2 filled, "Day 10" ringed with the key.
- "Today's reward under it" is checked by text only, and only on days with no prize (`:82-86`). No round shows the key or the boss crate in the line. Add `2` (one `.qo-streak-art.key`) and `6` (one `.boss-crate-art` in the line). The boss crate's drawing has text of its own ("?", "BOSS"), so count the art rather than match the line's text.
- "Today's ringed" asserts the class `today` (`:92`), never the ring. The ring is the only sign of today, so a style change that drops it would pass. One computed-style check is enough: today's bubble has a `box-shadow` and a border color that differs from an unplayed bubble's.

**S5. A screen reader hears only "Day N" for each bubble, and the reward line leaves out the prize.** `packages/app/src/components/StreakTrack.tsx:59-74`, `:85-101`
The list's label gives the count ("Week 1 of your streak: 4 of 7 days played"). Each item reads "Day 3" with nothing about played, today or its prize: the check, the ring and the art are all hidden from it. The line under the track reads "Play a game today: +200 XP" on a day that also pays a crate, a key or a boss crate, because the three drawings are `aria-hidden`.
- Put `aria-current="date"` on today's item.
- Give each item its words, as a label or hidden text: "Day 3, played, crate key", "Day 7, boss crate".
- Add hidden text for the line's drawings: "and a crate", "and a crate key".

**S6. The top-bar badge is the builder's call on Eric's Nov 10 rule, so show Eric the home still.** `packages/app/src/styles.css:10618-10624`; `e2e/home-layout.spec.ts:566-568`
The guard reads every `svg` in the five top-bar buttons and expects no fill ("just black and empty on the inside"). The flame is drawn as a CSS background on the badge, so the guard is unchanged and still passes. The bar now has a filled, colored flame in it all the same. Friends' count pill is the precedent, and the decision note records this as a call made. I could not see whether the mockup Eric approved on Dec 4 showed home's badge. If it did not, one phone top-bar still (light and dark) with the pop-up's stills settles it.

## Nit

- **N1.** Tab leaves the note. `StreakTrack.tsx:136` is `aria-modal`, with no focus trap. From "OK", Tab goes to the page (a computer: the right panel's FRIENDS button), and Shift+Tab goes to "Got it" under the note, where Enter closes the whole pop-up. The Quests pop-up has no trap either, so this matches what is there.
- **N2.** Until the streak is read, day 7's bubble is grey, which bends "always gold". `styles.css:29190-29193` uses `opacity: 0.55`, so the track's line also shows through both prize bubbles. A grey filter without the opacity fixes the second. The check for "always gold" (`quests.spec.ts:114`) reads the computed background, which stays gold under the filter, so it passes either way.
- **N3.** A count of two or three digits covers the lower part of the Quests icon. The badge is 34 px wide for "13" and 41 px for "100" on a 40 to 44 px button. It stays inside the button and nothing moves.
- **N4.** `styles.css:29005` sets `outline: none` on the ⓘ, and the focus ring is drawn on the panel with `:has()` (`:28989`). A browser without `:has()` (Firefox before 121, Safari before 15.4) shows no focus ring at all.
- **N5.** If the streak arrives after the pop-up has opened, the gold line jumps to its length. The grow animation ran once at scale 0 (`styles.css:29059-29064`). Rare: Quests is enabled only after the profile is read.
- **N6.** `e2e/home-layout.spec.ts:611`: the rounds `""`, `"0"` and `"none"` expect an empty, greyed badge. Home shows that before the profile or the switch is read, so they pass at once and prove nothing about the switch. Only `4` and `12t` do. Harmless.
- **N7.** At 320 px wide the labels of week 15 ("Day 99", "Day 100") overlap by 1 px.
- **N8.** `docs/areas/hub.md:30` (edited this round) still writes the profile's flame as "· 🔥 12". The code draws our `Flame`. Say "our flame and 12" so the docs match "no stock emoji anywhere".

## Changed or removed checks (old → new)

- `e2e/home-layout.spec.ts`, "the day streak (Dec 3) at the top of your card…" → removed with the strip. New: "the day streak on home (Dec 4)…" (`:602`): the badge's number and `off` class, the badge inside its entry, and the same boxes for the card, RANKED, PLAY and the entry across five states.
- `e2e/home-layout.spec.ts`, "your tag sits above your pawn's head": short card at ≤ 460 px (computer) or ≤ 300 px (phone) → ≤ 189 px; `if (pawn) expect(…)` → `expect(…)`. Both are main's.
- `e2e/home-layout.spec.ts`, "phone: home fits the screen": pawn ≥ 48 px on cards of 200 px or more and ≥ 30 px from 90 px → pawn ≥ 48 px always. Main's.
- `e2e/home-ranked.spec.ts`, "test rank and level": the `(admin[sel] || player[sel]) &&` skip → removed. Main's.
- `e2e/quests.spec.ts`: one check added (`:68`), none changed or removed.
- `e2e/areas.json`: `StreakStrip.tsx` leaves home's area; `StreakTrack.tsx` joins the Quests area (its specs include `home-layout`, which holds the badge's check).

Against the merge base with main (6c69f8ac), `home-ranked.spec.ts` has no diff and `home-layout.spec.ts` differs only by the new check (25 lines). The guards are back to main's.

## Checked and fine

**The right day, filled and ringed** (the same at every size, light and dark):

| `?streak=` | Count, week | Filled | Ringed | The line |
|---|---|---|---|---|
| 0 | Start a streak today, Week 1 | none | Day 1 | Play a game today: +200 XP, crate |
| 4 | 4-day streak, Week 1 | Day 1 to 4 (key ticked) | Day 5 | Play a game today: +200 XP, crate |
| 6 | 6-day streak, Week 1 | Day 1 to 6 | Day 7 | Play a game today: +200 XP, crate, boss crate |
| 7t | 7-day streak, Week 1 | Day 1 to 7 | Day 7 | Tomorrow: +200 XP, crate |
| 9 | 9-day streak, Week 2 | Day 8, 9 | Day 10 (key) | Play a game today: +200 XP, crate, key |
| 13 | 13-day streak, Week 2 | Day 8 to 13 | Day 14 | Play a game today: +200 XP, crate, boss crate |
| 100t | 100-day streak, Week 15 | Day 99, 100 | Day 100 | Tomorrow: +200 XP, crate |
| 2s | 2-day streak, Week 1 | Day 1, 2 | Day 3 | You missed yesterday, and your streak was saved. |
| none | Day streak, Week 1 (greyed) | none | none | empty, same height |

- **Prizes on the right days.** The key is on day 3 and day 10, the boss crate on day 7 and day 14, from `streakPrize(n)`, which is the server's rule. The key's drawing fills its bubble inside the ring. Day 7's bubble is gold when unplayed, today and played.
- **Labels.** Always "Day N". "Today" appears nowhere.
- **One size, nothing shifts.** The card, the panel, the track, the line, the rows and "Got it" have the same boxes in all nine states at each size. Home's card, RANKED row, PLAY and the Quests entry have the same boxes with and without a streak. A phone's badge is positioned on the button's corner. On a computer only the badge's own left edge moves with the digits.
- **It fits.** 360 × 640 and 390 × 844: no scrolling. At 375 × 553 (an iPhone SE in Safari) the pop-up scrolls 38 px, and at 320 × 568 it scrolls 44 px; both are under the 360 × 640 floor home's guard uses, and the pop-up is built to scroll. The note fits every size, 320 × 568 included.
- **A guest or no streak.** Where sign-in is set up, a guest's Quests button is disabled and the badge is greyed. A player with no streak gets "Start a streak today" and a greyed badge with no number. A streak the server couldn't send gives the greyed panel, the same size, and the note still opens.
- **Home after the strip.** No leftovers. `styles.css` differs from main in three places only (the badge, the note, the track). Nothing in the app, e2e or `docs/areas` names `.fd-streak*`, `has-streak`, `StreakStrip` or `homeStreak` any more. `Home.tsx` differs from main by five lines.
- **The badge's flame** has the same two paths and colors as `Flame` (`StreakFire.tsx:24-31`; #ff8a1f and #ffd34d), and `Flame` uses those colors in light and dark too. Greyed is a grey filter at 60%. It is a still picture.
- **Escape.** It closes the note first and puts the focus back on "Got it". A second Escape closes the pop-up. Enter on the ⓘ opens the note. A tap outside the note's card closes only the note.
- **No stock emoji** in any line of app code or test this round adds.
- **The test switch** `?streak=` is read through `testParams()`, so it does nothing for players.
