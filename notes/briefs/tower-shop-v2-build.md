# Tower shop v2: the build (Opus, xhigh)

Effort xhigh: tickets, prices, odds and items (money-like state, stored data, fair play). Full lane per PR: `full-e2e` label, an
independent review, delta re-reviews. Runs alone (no other Opus helper beside it).

## The design (approved)
`docs/ideas/tower-shop-v2.md` on branch `claude/tower-shop-v2-design` (not merged; bring the doc and `mockups/tower-shop-v2/` into
your first PR). Read it all, including "Eric's answers (Dec 6) and the director's calls" at its end: Crystal Ball is the name and
reuses the 50 v 50 power-up's arrows and numbers; Queen's Return very rare, lands on your turn at about 6 pawns down on a safe quiet
square; the seal buys any held item back for half, rounded down; no Guard or Calm; prices as designed. Built already (reuse, don't
rebuild): tickets v1, the seal's shop, the piece items (step 2), the Dice Block (#1305, #1309). Read `docs/areas/battle-tower.md`,
`docs/areas/shop.md`, `docs/areas/fairplay.md`, `.claude/LESSONS.md`, `docs/rules/writing.md`, `docs/rules/eric.md` first.

## Phases: one branch and PR each, in order (Eric asked, Dec 7 1:05 AM, for it after the town and the boss fix)
- **A. The shop's rules** (branch `claude/tower-shop-v2-a`): the 20-item catalog in settings (price, tier and weight, unlock, limit,
  use), the rotating slots drawn by weight from what's unlocked, the free refresh once a visit, hold up to 3 (engine lines at most 1),
  sell back for half, the new ticket base (5, +1 every 20 floors), the God King's menu listing "Your items". Items already built keep
  working; items not built yet don't show in the shop until phase B ships them (a flag a row).
- **B. The new items' effects** (`claude/tower-shop-v2-b`): Extra Time, Spyglass, Hush, Extra Strike, Roadblock, Freeze, Lullaby, Sleepy
  Bosses, Pawn Pair, Second Stand, Reserve Rook, Queen's Return, as the doc says each is built. Tested against every tower boss with powers.
- **C. Crystal Ball and best-move tickets** (`claude/tower-shop-v2-c`): the 3 lines from the God King, kept out of fair play's signals,
  the server's cap of 3 helped moves a game; best-move tickets (+1 each, at most 3 a floor) as the doc defines them.
If you find a better split, say so in phase A's PR body and go on with it.

## Each phase
- The server is the authority on tickets and items (no client-trusted counts); stored data through a migration if needed.
- Unit tests for the rules; e2e in `e2e/battle-tower.spec.ts` (or its area's specs per `e2e/areas.json`); every key size for any screen
  you change (`node scripts/key-sizes.mjs`), stills to `notes/assets/tower-shop-v2/` on claude/director-notes (never under docs/).
- `node scripts/impact.mjs` before starting and `--diff` before pushing.
- PR body in `notes/pr-body.md`, at most 40 lines (the prep refuses longer); a decision note at most 250 words.
- Push at each real step. Don't open the PR or message anyone; the director opens it, starts the review and merges on green.
- Commits end only with `Claude-Session: <your session URL>` (no Co-Authored-By). American English and American words.
- Work lean (CLAUDE.md "Working lean"). After phase A's push, stop and say so in your last message: the director starts B after A's review.
