# Wrangler's `?power=drag` always brings a drag (Dec 24, 2026)

- #1760's run had a flaky test: boss-smoke's Wrangler, `{ passive: false, ultimate: true }`, passed on its retry.
- Cause: his lasso needs a piece whose drag costs you 0.1 to 0.9 pawns. The smoke's knight shuffle keeps your pieces home, so he can only
  rope a pawn, and a pawn pulled one square forward is a free move for you. None of those is in the band. Then his showdown comes, the game
  is decided and he stops trying.
- It started with #1756, which made Medium without Maia play looser. In 40 simulated battles each, with the smoke's own moves, he never
  dragged in 4 since #1756 and in none before it. Before it, every first drag came on turn 3.
- Fix (my call): solo, `?power=drag` takes the drag nearest the middle of the band even when it's outside, as his showdown's test trigger
  already takes a line-up outside its band. A unit test plays the smoke's first moves against every first and second move of his, with a
  drag each time.
- The smoke and its assertion are unchanged. Real battles, and online, keep the band.
