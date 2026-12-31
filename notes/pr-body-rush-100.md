Eric, after his first battles of Rush (admins only): "Where are the champion cards? and also the games too fast should be like first to 100", "Change clock to 10 min", "the bar fills too fast and if possible can slow down all the movement of the units a hair like 20% slower without breaking anything".

**What changes in Rush**
- The first side to 100 points wins (was 21), and the clock is 10 minutes (was 5).
- Champions are in every battle, and the start page has "Your champions".
- Everything on the board plays at 80% speed (`RUSH.pace`; the app's `STEP_MS`). The rules' steps don't change, so no piece gets stronger or weaker.
- The bar fills about a third slower on the clock (85, 85 and 130% by level; it was 100, 100 and 150).
- The side that's behind gets 1% more bar a point (was 3%): leads are bigger now.
- On a phone 380 px wide or less the two names over the board are 11 px (were 13), so a score past 99 stands clear of "Computer".

**Checked**
- Played by hand on 390x844 and 1366x768, and the top line at 360, 390, 768 and 900 with 10:00 and three digits.
- Rush's own unit tests, and the typechecks of app, chess and sim.
- Quick timings with champions before the slower pace: about 3 minutes for someone who taps all the time, 6 to 8 in the middle for a careful player. On the clock they're a quarter longer or more.
- Known: the computer is too strong for a new player. That's being tuned next on `claude/rush-pieces`, for these numbers.

**Changed checks (old → new)**
- `rush.test.ts`: the computer against itself takes 2.3 to 4.5 minutes → 5 to 10.1; quiet for under 140 steps → 160 (one battle reaches exactly 140 in its longer second half); the battles' limit 9,000 steps → twice the clock; two bar checks take level 1's fill rate.
- `packages/sim/test/rush.test.ts`: a good player against hard 2.5 to 4.5 minutes → 5 to 10.1.
- `rush-pairs.test.ts`: the limit, the same way. `rush-hands.spec.ts`: "The first side to 21 wins." → "to 100"; the time-up test goes to the last step before the whistle by `RUSH.endStep`, not a fixed 5,999. The champion card test still checks the four other cards at once; the tapped card gets time to come back from its press (it's 6% smaller under the finger).
- `rush.spec.ts`: the last point is set from `RUSH.target` (20 → 99 points before it), and the end says "You win 2x" → "10x".
- `rush-feel.test.ts`, `rush-champ-stage.test.ts`: the screen's step (`STEP_MS`) in place of the rules'.

Lane: targeted. Decision: `docs/decisions/2026-12-31-rush-to-100.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
