## Update, Dec 4: the streak is in the Quests pop-up (Eric's approved mockup)

Eric, Dec 4: "I wanted to put the day streak into the quest … It looked good." Head: see the branch. Main is merged in again (#1225, #1228, #1231, #1233, #1234; no conflicts).
Stills: `stills/day-streak`, `build-quests/` (7). Decision: `docs/decisions/2026-12-04-streak-in-quests.md`. **No money rule changed** (no server or core file in this update).

**What changed since the last body**
- The streak's week is a track at the top of the Daily Quests pop-up (`components/StreakTrack.tsx`, ported from the mockup a0d68875): the flame and "4-day streak", "Week 1", 7 bubbles on a line,
  filled for the days played, today's ringed, the key and the boss crate in their bubbles, and one line under them. The line's gold grows to the last day played as the pop-up opens (a transform).
- Home's 7-day strip and today's-reward line are gone (`StreakStrip.tsx` and its 470 lines of styles). Home's card is exactly main's again, on every phone: the pawn, the tag and the short-card rules.
  This settles the review's M3 (the pawn and the strip's words lost on phones under 390 × 844).
- Home keeps the flame and the day count on the Quests entry: a badge on the corner of a phone's top-bar button, and at the end of a computer's Daily Quests row.

**Player-visible changes**
- Quests pop-up: the streak panel under the title, on a phone, a computer and over Chess Town. One size whatever it shows; greyed until the streak is read.
- A tap on the panel opens "Your day streak" (the same note as before) over the pop-up; Escape closes the note first. The mockup had no ⓘ: it's added, small, beside the count.
- Home: no strip. Our flame and "4" on the Quests button, greyed with no number until you have a streak. Nothing on home moves with it.
- Short screens (under 760 px tall): the quest rows are a little smaller so the pop-up fits 360 × 640 with nothing scrolling, as the mockup had it.

- Eric's notes on the mockup (Dec 4), built in: the day-3 key is as big as its bubble holds (18 px in the 26 px ring, was 11); day 7's bubble is always gold so the boss crate shows on it;
  every bubble is named "Day N" and today is shown by its ring alone ("Today" is gone). Week 2 goes on as Day 8 to Day 14, as the mockup had it.

**For the director**
- The phone's badge is a still picture (CSS), not an svg in the button: the top bar's icons stay outlines (Eric, Nov 10) and that guard test (`home-layout`, "the top bar … fits") is unchanged.
- The Quests button is disabled for a guest where sign-in is set up, so a guest sees the greyed badge and never the panel; "Sign in to keep a streak" is gone with the strip.
- The review (2c6be069): M1 fixed (prizes wait on a device's word; test), M2 fixed (merged), M3 settled by this move, S1 fixed (the late write; test). Still open: S3, S5, N1 to N7 as the last body lists.

**Changed checks (old → new)**
- `e2e/home-layout.spec.ts`: "the day streak … at the top of your card" (the strip's boxes, line and note on home) → removed; its line, 7 days, one-size and note checks moved to `quests.spec.ts`.
  New: "the day streak on home (Dec 4)": the badge's number and greyed state on the Quests entry, and the same boxes for home's card, RANKED row, PLAY and the entry with and without a streak.
- `e2e/home-layout.spec.ts` "your tag sits above your pawn's head" (short card ≤ 300, computer ≤ 460 → ≤ 189) and "phone: home fits" (pawn ≥ 30 on short cards → ≥ 48 always):
  both back to main's, as is `e2e/home-ranked.spec.ts` "test rank and level". The branch no longer changes any of the three.
- `e2e/quests.spec.ts`, new: "the day streak in the pop-up (Dec 4)": each state's words and line, 7 bubbles, the days filled and today ringed, the gold's reach, one size across states, the note and Escape.
- `e2e/areas.json`: `StreakStrip.tsx` (home's area) → `StreakTrack.tsx` (the quests area).

**Run locally**: typecheck; the app's unit tests (3,396 pass); 21 of the 23 specs `ci-select` names for these paths, both projects (246 pass, 51 skipped, 1 failed). The failure is
`age-gate.spec.ts:309` (phone): once the page sat at the splash, and alone on a fresh server its SQL helper got a 500 three times; it passes 6 of 6 on a warm server and on the merge commit
without this change, and no server file changed. Not run: `boss-smoke`, `boss-character`. The PR's own e2e run is the whole suite (`core/src/index.ts`).
