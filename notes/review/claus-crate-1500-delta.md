# PR #1500, the Claus Crate: delta re-review (Dec 18)

Reviewed `5dc49a00..b866289f` (head of `claude/claus-crate`), first-parent: `25e98539` (review fixes S1, S2, S3, N1 to N3), `4c46049a`
(merge of origin/main: `git show --cc` is empty, so it resolved no conflicts), `b866289f` (Santa's Sleigh colors). Read-only, effort xhigh.

**Counts: 0 blockers, 1 should-fix, 3 nits.**

Ran: `npx vitest run` core `crates`, `trades`, `bonus-crate` and server `claus-crate`, `ledger`, `trades` (6 files, 115 tests, all pass);
app `town-rides`, `ride-sound`, `hunchess-rides` (3 files, 48 tests, all pass, including the ride-cells hash check);
`npm run typecheck` (passes); `npm run handbook:internal` (no diff: the committed handbook matches its generator).
CI on `b866289f` was still queued when I looked.

## What I checked, and what holds

- **S3 can't grant twice.** The op key is still `claus-crate:<ledger id>` (ledger.ts:150), so the ledger's primary key lets one row in.
  The fix changes only the answer on a replay (locker.ts:333-337). `firstLeg` now also reads `source_id` (ledger.ts:587-588). That is the
  `matchId` that `leg.seriesCrates(..., matchId)` stored (ledger.ts:233, `l.source` in the row).
- **S3 can't answer "granted" for a match that didn't win it, as long as match ids are unique.** On a replay, the answer is
  `firstLeg.source_id === matchId`. Two different matches at once: one applies, and the other replays, reads the winner's match and answers
  false. The same match twice: both answer true, and there's one crate. A missing account or a deleted one answers false. The new test
  covers the retry, a second match and another account's same match id (claus-crate.test.ts:51-67). Its one caveat is nit N1 below.
- **`neverTrades` covers every path that trades.** It's the same check as before (`NEVER_CRATES` or `TRADES.lockedCrates`), now named
  (core trades.ts:22, used at :50). Every server path asks `copyTradeableAt`: `checkCopies` (trades.ts:373-393, used by `setOffer`,
  `setReady` and `confirmTrade` at :406, :449 and :562), `tradeHolds` (:253) and `tradeableOf` (:263). Gifts are one-way trades through the
  same `checkCopies`. There is no market, and nothing else moves an item between accounts. The Trade window greys Claus items "Can't be
  traded" from `tradeHolds`' null (Trade.tsx:49-54).
- **The keyless open can't open another crate without a key.** N1 is client-only: `more` in `CrateOpening` (Crates.tsx:1359). The server's
  gate reads `crate.keyless` from its own `crateDef(crateId)` (locker.ts:269, :298, :302). No client field reaches it (api.ts:1142 passes
  only bonus and etch). Only `claus-1` has `keyless: true` (core crates.ts:509). The delta didn't touch the server's open.
- **The sleigh's colors change no odds, pools or stored ids.** Core crates.ts changed only the sleigh's description and a comment (id, tier
  and `only` are the same). `sleighColors` and `redPaint` are drawing only (santas-sleigh.tsx). Only the sleigh's hash moved in
  ride-cells.ts:224, and the ride-cells test passes. `itemColor` falls back for an unknown color, so a stray finish can't crash the drawing.
- **No guard test changed beyond S2.** The PR's own test edits are: the e2e "the Claus Crate (Dec 17)" (it gained assertions; it's the new
  guard that S2 names), core crates.test.ts (added `neverTrades` checks), app hunchess-rides.test.ts (a new test), and server
  claus-crate.test.ts (the same-match retry `false` → `true`, as S3 intends, listed in the PR body). The diff to docs/rules/eric.md is
  only S2's three lines, nested under the "Show unowned" exception, with the right guard name. The events and squads spec changes come
  from main's merge.
- The CSS `.crate-room > .not-tradeable` matches only the crate page's new line. The Welcome page's "Not tradeable" sits inside
  `.welcome-crate-hero` (Crates.tsx:1050), so that rule doesn't touch it.

## Blockers

None.

## Should-fix

1. **The key-size sheets don't show the review's screen changes.** Crates.tsx:400-405 (the row's "No key needed" and its new "Not
   tradeable" line), :898 (a new line under the page's name) and :1721 (the reveal). The README on `claude/claus-crate-stills` says
   `claus-tab-`, `claus-page-` and `claus-reveal-key-sizes.png` are from `46aff4ab` (00:09). They predate `25e98539` (00:38). After the
   fixes, only the phone was shot (`claus-crate-not-tradeable-phone.png`). Eric's Dec 4 rule asks for every key size on a change a
   player sees. Failure scenario: on a tablet or a computer window, the row's extra line or the page's centered line crowds or shifts
   something, and nobody looked. (The risk is low, because the Welcome row uses the same `<span><NotTradeable /></span>` markup. Still,
   the rule asks for the sheets: re-shoot the tab, page and reveal sheets.)

## Nits

1. **`grantClausCrate` doesn't say that `matchId` must be unique per match.** locker.ts:317-329 (the docstring) and :337. S3's answer
   depends on it. Failure scenario: the dungeon's wiring passes a lobby code that gets used again (as `opKeys.onlineDrop` guards against
   with code + startedAt, ledger.ts:141). A later, different Santa win under the same code then answers `granted: true`, and the player
   is told they won a crate that wasn't given. No second crate is given. One line in the docstring is enough for the wiring PR.
2. **The PR body's "What changed" bullet is stale.** It still says Santa's Sleigh has "its body in the item's color with gold runners
   and trim". That contradicts Dec 18's colors, which the same body's "Sleigh colors" section gets right. Failure scenario: Eric reads
   the first bullet and expects the body to take the roll.
3. **The locker grid doesn't say "Not tradeable" on Claus items** (outside the delta; optional). At Crates.tsx:1865 and :1891-1896, only a HunChess
   ride gets "Not tradeable" (the Forge Crate's copy doesn't either). A Claus item there shows only its color and purity. The Trade window
   still greys it "Can't be traded". S1 asked for the row, page and reveal, and those are done. Failure scenario: a player browsing their
   locker can't tell that their sleigh can't be traded until they try.
