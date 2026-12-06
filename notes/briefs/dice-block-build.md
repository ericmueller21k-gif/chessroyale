# Dice Block: step 2, the build (Opus xhigh, full lane, runs alone)

Eric picked from the mockup and answered every question (Dec 6, 06:40 and 06:50 in notes/STATUS.md on claude/director-notes). Build it.

## Read first
- `notes/briefs/dice-block.md` on claude/director-notes: Eric's words, the director's calls 1-9, the tiers (`TOWER_SHOP.dice.tiers`), hints
  and reaction lines, step 2.
- `docs/ideas/dice-block.md` and `mockups/dice-block/` on branch `claude/dice-block-mockup` (the look, the timings, the measured pool in
  gains.json, the frame budget). The mockup's motion is the spec; its code is throwaway, so rebuild it in the app's own style, reusing what
  already works (the Carrot Patch's spin for the reel, the item landing's fall, the God King menu, the reaction-line categories).
- Eric's answers (STATUS Dec 6 06:40/06:50): faces show real outcomes while tumbling (no ?s); the boss move's first rolls are fine; it
  freezes as the bosses' own freeze does; he tests on his iPhone.
- `notes/briefs/tower-shop-v2-design.md` (its last section: the seal's "tap your king" line once a run after the first buy; the bosses'
  shared reaction lines by category with {piece}). Build only what the Dice Block needs from that; the rest of v2 is a separate build.
- CLAUDE.md, docs/rules/writing.md, docs/rules/eric.md, .claude/LESSONS.md, docs/areas/battle-tower.md and the tower shop's area page.
  Run `node scripts/impact.mjs <files>` before starting and `--diff` before pushing.

## How
- Branch `claude/dice-block` from main, one PR. Full lane: a stored item (buy, hold, use), board changes and the server must agree; the
  server decides every roll (seeded, never the device's word) and the engine picks every square and target (Eric's rule: the player
  never places anything).
- Every number in `packages/core/src/settings.ts` (`TOWER_SHOP.dice`: face odds, tiers, price). The measured gains table goes in the
  decision note so moves can be re-tiered from numbers.
- Tests: unit tests for the roll (odds over many seeds, a face that can't land is never drawn, the tiers), the server's apply, and an
  e2e check in the tower spec (buy, roll from the God King menu, the piece lands; a boss move lands). Watch it frame by frame with real
  taps (`npm run frames:boss`), check every key size (`node scripts/key-sizes.mjs`), and measure the frame rate (`@perf`, phone) since it
  adds an animation. Stills/GIFs go to notes/assets/dice-block/ on claude/director-notes, never under docs/.
- Decision note `docs/decisions/2026-12-06-dice-block.md`; update the tower shop's area page and the players' Handbook line for the item
  (writing.md).
- Push work in progress at each real step. Write the PR body to `notes/pr-body-dice-block.md` on claude/director-notes (a separate
  worktree; pull --rebase before pushing): what changed, what players see, checks changed old → new. Don't open PRs and don't message
  the director (it reads the branches). Commits end only with `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`.
- Anything only Eric can decide: write it in the PR body under "For Eric" and make the safest call meanwhile.
