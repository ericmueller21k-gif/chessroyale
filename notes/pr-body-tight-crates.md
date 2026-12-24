Title: Crates: an opening is shown once, and a lost answer never costs a second crate

**For players**
- A crate left halfway through its opening still comes back to its item after a reload. After Done, Open now opens your next crate; it showed the old item again and opened nothing.
- When the connection drops as you open a crate, the next Open shows the item you already got. It used to use up another crate and key and never show the first item, or, on your last crate, say you needed one.
- The same goes for the claw machine (it took a second token), a boss crate bought with tokens, a level's boss crate and a Coin Boost Crate.
- Wear with the connection cut goes back to Wear quietly; it was reported as a page error each time.

**Words:** none changed.

**How:** `postKept` (`packages/app/src/account.ts`) keeps the request id while the answer is lost, as coin buys already did (`sendBuy`). The server already answers a repeated id with the first result, so nothing on the server changed. The resumed reveal is cleared when it closes (`Crates.tsx`).

**Checks**
- New: `packages/app/test/kept-open.test.ts` (16 tests), and one test in `e2e/crate-banner.spec.ts` (reload, lost answer on the last crate, Wear with no connection). Both failed on the old code.
- Changed or removed: none.
- Ran: typecheck, all of `packages/app/test` (4,912 passed), and on the phone `crate-banner`, `claw` and `welcome-crate`.
- By hand on phone and computer: all 19 crates opened, and the claw, a level's pick, the Welcome Crate and the Forge Crate with the answer lost.

**Odds, checked with no change needed:** 1,000,000 rolls of each crate, 2,000,000 claw plays, and 38,000 opens by the server's code against a database. All match the settings, the crate pages and the Handbook's numbers.

**Screens:** no layout or drawing changed, so there is no key-sizes sheet.

**Lane:** full (crates, keys and tokens; `account.ts`). Needs a second reader and the `full-e2e` label.
**Docs:** `docs/areas/shop.md`, 3 lines.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv6csPdr6e6CtSjjuy
