# Scoresheets build, part 1 of 4: core rules and stored data (Opus, xhigh, alone; full lane)

Eric, Dec 17, after the sword sheets, the flow video and the Forge window stills: "All looks good very good." Design C (the Checkered
Blade, king's-crown pommel) is the pick. Build it all behind `TRACKERS.enabled` (false), in 4 PRs, one after another:
1. **This job: core and stored data.** No screens.
2. Screens: the walrus and the Forge window, the sword moment, the item picker and anvil, the card's Scoresheet plate, the Locker mark,
   the end-page line and its popup, the odds panels, the Handbook line (all from the mockup branches).
3. In game: the pop in the player strip, the tap-your-pawn view, the Focus mode setting.
4. The "Item Forger" quest and the Forge Crate.

## Read first
CLAUDE.md, `.claude/LESSONS.md`, docs/areas/{shop,payments,accounts,fairplay,ranked}.md, and from branch `claude/director-notes`:
`notes/briefs/item-trackers.md` (the whole design: "THE DESIGN NOW" and every section after it is the truth; earlier sections are
history). From branch `claude/scoresheet-mockup`: `notes/scoresheet-proposal.md`, its "What counts as your capture" section (the
counting rules: use them, except that the shop part is replaced by the Forge). Branch `claude/forge-mockup` has the mockup's code (the
tier odds, the etching names and the sword art in `packages/app/src/forge-swords.ts`); reuse names and data from it, not its UI code.
Run `node scripts/impact.mjs` on your planned files before starting.

## What this PR builds
- **Settings** (`packages/core/src/settings.ts`): `TRACKERS` { enabled: false, forge price 500, tier odds Silver 60 / Gold 28 /
  Platinum 10 / Transcendent 2, crate etching chance 25%, slots 3, forged-item trade wait 30 days }.
- **Core catalogue:** the 18 singles, the 30 "X taken with Y" by tier (the brief's spread), the 4 Transcendent (Queen's Guard, Rook's
  Rampart, Knight Errant, Bishop's Mitre: captures, moves and checks by that piece). Each with an id, a name and its tier.
- **Core `forgeable(def, copy)`**: its own exclusion list (Welcome Crate items, HunChess gold rides, the Weekly Cup chest's item, admin
  copies, residents' copies), then Legendary, Mythic, riders, top-spin items. One unit test per exclusion. It also gates crate rolls.
- **Core slot rules** (pure): add a forged etching to a copy (no exact duplicate; on a full item the player names what to replace; a
  Transcendent takes all 3 slots and replaces both forged singles; a single over a forged Transcendent replaces it; the crate etching is
  never replaced and makes "4/3" possible). A replaced count is gone.
- **Core counting** (pure): from a game's moves and the player's side, the count for each etching kind. Test it on real PGNs, en
  passant, promotions and underpromotions, king captures, checks by each piece.
- **Stored data** (D1 migration): etchings on a copy (kind, slot or crate, count), per-game count rows so a voided game takes its counts
  back, forges in inventory (tier, unused; never tradeable), `items.no_trade` on a copy.
- **Server:** counting at the match's end in the same write as its results, only for the games the proposal says count (server-recorded
  games against real people: no bots, solo, tower, private lobbies or one-device games; not during fair play's lock); fair play's void
  takes them back. The Forge buy (coins through the wallet ledger, earned coins first; the tier rolled on the server and stored before
  it's shown so a retry lands the same; off where crates can't be bought, `crateBuyingHere`), applying a forge to a copy, the crate
  open's 25% etching roll for forgeable items (odds panels' data says so), trades carry etchings, a forged copy waits 30 days before
  it can be traded, and `no_trade` copies can't be traded. All behind `TRACKERS.enabled`; admin accounts can use it while it's off.
- **Docs:** a decision note (≤250 words), a new area page `docs/areas/scoresheets.md`, shop.md and payments.md touched where they
  change, `e2e/areas.json` paths.

## How
Branch `claude/scoresheets-core` from main. Full lane: the director adds `full-e2e`, starts an independent review and one delta
re-review. Write the PR body (≤40 lines; list changed test checks old → new) to `notes/pr-body-scoresheets-core.md` on your branch's
root, push, and report to "@parent" with send_message. The director opens the PR. Push work in progress at each real step. Waiting:
`timeout 590 bash -c 'until <done>; do sleep 30; done'`. Helpers never list processes, inspect /proc or the environment, print env vars,
call session/agent tools beyond the report, or read auth/config files. Never force-push or rebase a pushed branch. Commit messages end
only with the Claude-Session line (no Co-Authored-By). American English.
