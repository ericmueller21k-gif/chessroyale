## What changed
- A friend's profile gets **Trade**, under Challenge and Remove Friend. It opens the trade page over the profile, in the shop's frame.
- The trade page shows YOU GIVE | NAME GIVES, a Ready on each side, and your locker underneath. When both sides are Ready, "Check your trade" opens: "Trades are final.", then Confirm. Gifts are supported.
- Waiting trades are counted on Trade, in Friends, and on the Friends badge.
- Polling uses the one-row pulse, and each trade change notifies the other player's app at once.
- New **PAUSE_TRADES** switch: changes answer 503 with a plain line.
- The Handbook "Trades" section and the Terms lines go live with `TRADES.enabled`. The Belgium line is in Crates and the Terms now.
- Scenes `trade`, `trade-final`, `trade-gift`.
- Docs: `docs/decisions/2026-12-16-friend-trades-screens.md`, plus the shop.md, hub.md and ops.md pages.

## What players see
Nothing while `TRADES.enabled` is off. Admins see Trade and the trade page. Everyone sees the Belgium line in the Handbook's Crates and the Terms.

## Lane
Targeted, plus one quick review. CI runs the whole suite (settings.ts and pauses.ts are shared foundations).

## Stills
Branch `stills/friend-trades`, folder `screens/`:
- `sheets/`: every key size, light and dark.
- `flow/`: phone and computer.
The director checked them. On the 360 × 640 phone the page scrolls, under the small-phones rule.

## Checks changed old → new
- `packages/app/test/handbook.test.ts`: the Terms line "…sold for coins in the Shop." → "…, except in Belgium.". A new test covers the Trades section and the Terms lines, with the switch off and on.
- `e2e/trades.spec.ts`: a new test that runs a trade through the screens.
- `e2e/areas.json`: the trades area gains the app files.
- No eric.md guard test was changed or removed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
