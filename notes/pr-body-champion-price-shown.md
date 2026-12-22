# You're never charged a price you didn't see

The follow-up to #1673, from its review. A Shop page left open over a price change showed 500 coins and paid 800. Now that buy is refused, nothing is charged, and the page shows the new price.

**What changed**
- Every key, crate, bundle and champion buy sends the price the page shows (`priceNow` in account.ts). The server still charges only its own; if they differ it answers 409 with the price now (`otherPrice` in accounts.ts). A retry of a buy that went through is answered first.
- The Champions tab and the buy's window read the shared price, so a discount shows right there.
- The last champion: when a retry overlaps its first try, the server looks for that buy once more before saying you have them all.
- settings.ts and the decision note say 500 coins is Eric's price.

**What players see:** "The price is 800 coins now. You weren't charged." in the buy's window. Its rows, the button behind it and the next Buy use the new price. Short of it, Buy is greyed and the line stays. The window keeps its size.

**Left out, on purpose**
- A change to which champions are on sale isn't checked. An open page can't show the new odds until it's reloaded, so it needs its own line and a reload.
- The board keeper, the Forge and God King effects buy another way and send no price yet.
- A buy that sends no price still goes through: only a page opened before this change does that.

**Checks, each seen failing with its fix taken out**
- `champion-shop.test.ts`: four buys at a higher, lower or bad price are refused uncharged; the last champion's overlapping retry.
- `key-buy.test.ts`: the price sent, the new one kept and sent next, the discount taken off a champion.
- New, not run against the old code: `e2e/champion-shop.spec.ts`, a price that changed, champion and key, phone and computer.

**Changed checks, old → new:** `e2e/champion-shop.spec.ts`, what a buy sends: only `request` → `request` and `price`. No guard test of `docs/rules/eric.md` changed.

**Results**, with main at 146b9926b: app (4,699), server and core (3,790) unit tests, typecheck of core, app, server and e2e, the three champion e2e specs and the Shop's two buy tests pass. The rest is CI's. `e2e/profile.spec.ts:915` (refunds) stays red here until #1673's test is fixed.

**Lane:** full (money): label `full-e2e`, delta review after. Sheets at every key size: `stills/champion-price-shown`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvv1Qpz8Zqjhxsa3Gj
