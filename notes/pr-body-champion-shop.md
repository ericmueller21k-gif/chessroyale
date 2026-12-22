# Champion shop: one random champion in a random color, for coins

The Shop's Champions tab sells one random champion in a random color. **Nothing is on sale yet:** `SHOP.champions.roll` lists the champions
that can be rolled and is empty until the director says which are ready, so the button stays greyed.
**Built on #1635** (the Goose, with the opening #1615): merge that one first.

**Server**
- `POST /api/shop/champion` takes 500 coins (a placeholder) and gives the copy in one ledger op. Champions are equally likely, colors follow `CHROMAS`,
  and a pair you have is never rolled. A retry answers the first result. Closed in Belgium and while the shop rests, as crates are.
- `POST /api/shop/champion-on` wears one you own, in its primary or secondary colors, on the account.
- New tables `champions` and `champion_on`, both in the account's download and its deletion. No champion trades for now.

**App**
- The button opens the Shop's blue window. Bought, champion-reveal's opening plays and ends with Use and Done. It's greyed once you have them all.
- His preview has your colors, "Swap colors" and Use. The locker has a Champions tab with the same choice. A tester's pick wins on that device.
- Nothing is paid until the opening's files are here; if it fails as it draws, a plain window names your champion. A page too old to draw it says to reload.
- `account.ts`: coin buys go one at a time, and a late shop answer changes only what its request did (two overlapping buys showed the wrong coins and items;
  the account was right), nor does a late profile read undo a buy. A chat pack's lines show as it's bought. A pick never reaches the next account.

**Player-visible changes**
- The locker's Champions tab; three rows of three tabs on a phone (were 4 + 3); at 360 × 640 its window is 164 px tall (was 252).
- 1024 × 768: the locker and the champion preview no longer run under the friends panel; champions stand two a row there, and the Shop's four tabs no longer stick out of the column.
- The preview's Last Stand leaps lower, so no champion is cut by the top of the stage. "Show odds" shows your own odds, as percentages. Testers: Settings' "His own" color is now "Original".

**Checks changed (old → new).** None guards a rule in `eric.md`.
- `shop.spec.ts`, the locker's tabs: 7 → 8; phone rows 4 + 3 → 3 + 3 + 2; computer row 7 → 8.
- New: `champion-shop.spec.ts` buys each champion there is and watches the opening play for that one; the opening's files missing, late or failing. `areas.json`: the tab and the opening run it too.
- `champion-tab.spec.ts`: odds "1 in N" → percentages; the odds' sentence is core's; `data-look` "secondary" → "black". `champion-tab.test.ts`: its odds checks go (core tests them); the leap's height over 15 → over 8.
- `arrival.test.ts`: `/api/me` 23/15 → 24/16 statements, 16 → 17 in the same 3 trips; its saved answers gain `champions`.
- `account-data.test.ts`, `ledger.test.ts`: the two tables. `payments.test.ts`, `handbook.test.ts`: the returns lines and terms, with and without a roll.

**Run locally:** typecheck; 8,199 unit tests; `champion-shop`, `champion-tab`, `champion-open` and most of `shop.spec`. Stills: `stills/champion-shop`. Full lane: `full-e2e`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsXhA14seUVbetQzp8
