# The guest merge is deleted (Dec 14, 2026)

**Eric (Dec 14):** "We don't care about guest accounts... You don't need to worry about keeping guest shit on the books for anything."

**What changed:** since #1415 a sign-in joins only a signed-in account, so the merge in `signInOnce` (a guest's results, items, coins,
crates, tokens, ranks, climbs, quests, reports, fair-play and chat files moved to the account it signed in to) could no longer be
reached from the API. It is deleted, with every helper only it used: `fairPlayMoves` (and `bossMoves`), `chatModMoves`, `shopMoves`,
`lockerMoves`, `tokenMoves`, `mergeMoves`, `modeMoves`, `rankedMoves`, `towerMoves` (and `holdsPartyCopy`), `towerShopMoves`.

**Now:** where sign-in isn't set up (local, e2e), a guest signing in to an existing account signs in as if signed out. The browser gets
the account's session; the guest's row is left alone and nothing of it moves. Signing up in place (a guest adding its first email or
Google account) is unchanged.

**Calls made:**
- Rows the merge wrote stay as they are. `owedLevels` still reads an old merge's ledger legs, so a level a merged guest was paid is
  never paid again; its test now puts those legs in by hand. Fair play's "guest …" and chat's "merged" log lines still read as before.
- Tests that only tested the merge are deleted; tests that also covered the download, deleting, the ledger or fair play keep those
  parts.
