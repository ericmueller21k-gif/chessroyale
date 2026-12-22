# You're never charged a price you didn't see

The follow-up to #1673, from its review. A Shop page left open over a price change showed 500 coins and paid 800. Now that buy is refused, nothing is charged, and the page shows the new price.

**What changed**
- Every key, crate, bundle and champion buy sends the price the page shows (`priceNow` in account.ts). The server still charges only its own; if they differ it answers 409 with the price now (`otherPrice` in accounts.ts). A retry of a buy that went through is answered first, and a buy refused for its price keeps its request id, so a first try that lands late isn't paid for twice.
- The Champions tab and the buy's window read the shared price, so a discount shows right there. The Crates tab's line about a key's price reads it too.
- The last champion: when a retry overlaps its first try, the server looks for that buy once more before saying you have them all.
- settings.ts and the decision note say 500 coins is Eric's price.

**What players see:** "The price is 800 coins now. You weren't charged." in the buy's window. Its rows, the button behind it and the next Buy use the new price. Short of it, Buy is greyed and the line stays. The window keeps its size.

**Left out, on purpose**
- A change to which champions are on sale isn't checked. An open page can't show the new odds until it's reloaded, so it needs its own line and a reload.
- The board keeper, the Forge and God King effects buy another way and send no price yet.
- A buy that sends no price still goes through: only a page opened before this change does that.

**Checks, each seen failing with its fix taken out**
- `champion-shop.test.ts`: four buys at a higher, lower or bad price are refused uncharged; the last champion's overlapping retry.
- `key-buy.test.ts`: the price sent, the new one kept and sent next under the same id, the discount taken off a champion.
- `e2e/champion-shop.spec.ts`, a price that changed, champion and key, phone and computer: seen failing on its last part, that a price that went down is no discount and nothing is struck through. Its other parts, the Crates line's too, weren't run against the old code.

**Changed checks, old → new:** `e2e/champion-shop.spec.ts`, what a buy sends: only `request` → `request` and `price`. No guard test of `docs/rules/eric.md` changed.

**Results**, with main at 64501422 merged (6f9b261a3): typecheck of every package and e2e, 249 unit tests of the Shop, champions, trades and payments, and the three champion e2e specs pass. Before that merge: all app, server and core unit tests, and the Shop's two buy tests. The rest is CI's.

**Lane:** full (money): label `full-e2e`, reviewed at 67195095a, and the delta at 23d3f8688 was clean. After it: main merged, and one comment in account.ts. Sheets at every key size: `stills/champion-price-shown`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvv1Qpz8Zqjhxsa3Gj
