# Three guard tests fixed (Dec 28, 2026)

These tests guard rules of Eric's (`docs/rules/eric.md`), so each edit waited for his OK. He said yes on Dec 28, in the director's chat. No
check is removed or loosened.

- **`e2e/town-tags.spec.ts`, "name tags show only near you…":** it looked 600 ms after the sidekick arrived → it looks once every tag has
  stayed in place for 600 ms. A guest still walking left the picture between the test's two looks, and its tag with it.
- **`e2e/squads-replay.spec.ts`, both Relay tests:** each board started from a drawn opening → from locked pawns with kings and rooks
  behind them. The test's simple moves could lose its squad two boards in a few turns: knocked out, and no next move came.
- **`e2e/town-chat.spec.ts`, the tag its messages end in:** random letters → `plainTag`, which draws again until the server's chat filter
  lets every message through. The filter refused about 1 random tag in 2,000. This replaces the last exception in
  [2026-12-23-test-tags.md](2026-12-23-test-tags.md).

**Left as it is:** the name tags test shares its town with other tests, so another test's guest could still leave between the two looks.
