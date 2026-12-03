## First hour, PR 2: the first 50 v 50

Three fixes from the first-hour review (`review/fable-first-hour`), per the brief `notes/briefs/first-hour-fixes.md`. Targeted lane.
The calls are in `docs/decisions/2026-12-03-first-50v50.md`; `docs/areas/crowd.md` and `ranked.md` follow them. Mockups (the built
screens, phone 390 and computer 1366): `notes/mockups/first-hour/` on `claude/director-notes`.

**What a player sees change**
1. **An early cut's result leads with where you went out:** "Out at move 14" over "82nd of 100", in the plain tone. "Defeat" and
   "Victory!" stay for a player still in at the end. A gold **Play again** sits between your row and the table of everyone; the table
   keeps its place under it, and the foot keeps Home alone (one Play again on the page).
2. **A player's first two 50 v 50s coach in the status box** that says "Waiting…" on their own pick (`crowd-coach.ts`,
   `CROWD_COACH.matches`): "Tap a piece, then a square. Your team's picks decide.", then "You score more the closer you get to the best
   move.", then "The lowest 16 on each side are cut after move 14." until that move has passed. Each fits the phone's one-line box at
   320 px. **"forgiven", "no allowance" and "not capped" are now "not counted" and "counted in full"** wherever they show (the reveal, the
   boss dock, the internal handbook; `ALLOWANCE_WORDS` in `game.ts`).
3. **"Play a bot while you wait" from the start of PLAY's 1 v 1 search, the search still running.** The stage's box is there from the
   start ("Your search keeps going if you play a bot.", Keep waiting greyed until the search widens), so nothing moves at the widening. A
   game found ends the bot game with the found sound (nothing of a bot game is recorded). The bot game's Play again is another with the
   search still on; its Home goes home with the search on. No search bar over the bot game: it would push the board down as it came and
   went. A town table's search is unchanged.

**Lane:** targeted, but `screens/Play.tsx` and `e2e/helpers.ts` are shared foundations, so CI runs the whole e2e suite.

**Checks changed (old → new).** None guards a rule in `docs/rules/eric.md` (Eric's "nothing hidden, nothing shifts" is what the 1 v 1
box follows).
- `e2e/ranked-1v1.spec.ts`, "nobody to play: … Keep waiting, or a bot (unranked)" → "… or a bot while you wait, the search still running
  (Dec 3)": the box from the start (Keep waiting greyed, then enabled at the widening, greyed again after it), its box equal through all
  three; "Play a bot (unranked)" → "Play a bot while you wait"; new at its end: someone else searching is found, and Ann goes to that game.
- `e2e/crowd.spec.ts`, the opening allowance's test: "… is forgiven, said in one line" → "… isn't counted, said in plain words (Dec 3) in
  one line"; the words "forgiven" / "no allowance" → "not counted" / "counted in full"; new: the coach's first line, and all three lines
  fitting the box at 320 px. The long 50 v 50 test: new checks of the headline ("Out at move N" with your place, or the team's result)
  and the one gold Play again between your row and the table.
- `packages/app/test/internal-handbook.test.ts`: the allowance's three phrases, in the new words.
- `e2e/helpers.ts`: contexts that skip the walkthrough start past the coach (`hunchess.crowdCoached` = 99); a test of the coach sets "0".
- `e2e/areas.json`: `crowd-coach.ts` in the Crowd area; `e2e/desktop-board.spec.ts` added to the Ranked 1 v 1 area's specs (it reaches the
  duel through the search stage's bot button, so a change to `Duel.tsx` must run it).
- `e2e/desktop-board.spec.ts` (duel setup only, line 79): taps "Play a bot while you wait" (was "Play a bot (unranked)"). No check of the
  board's size changed; the old label had made the duel's two tests time out on CI. `scripts/frames-versus.mjs`: the same label.

**Proof:** `npm run typecheck`; the app's unit tests and core's votes; e2e locally: `crowd.spec.ts` (both projects) and
`ranked-1v1.spec.ts`'s "nobody to play".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzG6pHPCn56K6FfKu
