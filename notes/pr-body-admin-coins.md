## What changed
- The shop's Crates tab, in "Admin: test grants", has a new button, **+100,000 coins**. Eric asked for 100,000 coins to try the new champions with.
- `POST /api/locker/grant` takes `coins`: admins only, at most `BOSS_TOKENS.coinsGrantMax` (100,000) at once, one ledger op per request (a retry gives nothing more), reason "admin grant". Anyone else gets the same "Not found" as before.
- The coin count at the top of the shop follows at once.

## What players see
Nothing. The box is only there for an admin.

## Lane
Full (wallets): the whole suite, and an independent review of the diff.

## Tests
- New in `boss-tokens.test.ts`: a player can't; the cap; the same request twice gives once; negative, zero, fractional and text amounts give nothing; the ledger and the wallet agree.
- Added to `shop.spec.ts`: the button adds 100,000 to the count at the top.
- Test checks changed or removed: none.

Decision: `docs/decisions/2026-12-22-admin-coins.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
