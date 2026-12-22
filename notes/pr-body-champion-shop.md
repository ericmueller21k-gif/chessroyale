# Champion shop: one random champion in a random color, for coins

The Shop's Champions tab sells one random champion in a random color. **Nothing is on sale yet:** `SHOP.champions.roll` lists the champions
that can be rolled and is empty until the director says which are ready, so the button stays greyed.
Main is merged in, with all six champions (the Bunny and the Baboon too). A trial with all six in the roll passed the shop's and the tab's tests.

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
- 1024 × 768: the locker and the champion preview no longer run under the friends panel; champions stand two a row there. The Shop's four tabs keep to their column up to 1239 px wide (main: 1100).
- The preview's Last Stand leaps lower, so no champion is cut by the top of the stage. With the maintenance banner or the search bar up, a shop or locker pop-up sits in the middle of the space under it (at 640 px tall the preview was 13 px under the banner). "Show odds" shows your own odds, as percentages. Testers: Settings' "His own" color is now "Original".

**Checks changed (old → new).** None guards a rule in `eric.md`.
- `shop.spec.ts`, the locker's tabs: 7 → 8; phone rows 4 + 3 → 3 + 3 + 2; computer row 7 → 8.
- New: `champion-shop.spec.ts` buys each champion there is and watches the opening play for that one; the opening's files missing, late or failing. `areas.json`: the tab and the opening run it too.
- `champion-tab.spec.ts`: the buy greyed → greyed only while nothing is on sale; odds "1 in N" → percentages; the odds' sentence is core's; `data-look` "secondary" → "black". `champion-tab.test.ts`: its odds checks go (core tests them); the leap's height over 15 → over 8.
- `arrival.test.ts`: `/api/me` 23/15 → 24/16 statements, 16 → 17 in the same 3 trips; its saved answers gain `champions`.
- `account-data.test.ts`, `ledger.test.ts`: the two tables. `payments.test.ts`, `handbook.test.ts`: the returns lines and terms, with and without a roll.

**Run locally:** typecheck; 8,263 app, core and server unit tests before the last merge, and the app, core and champion ones after it; `two-boards`; `champion-shop`, `champion-tab`, `champion-open`; `shop.spec` before the last merge (all on the computer, five tests on the phone). Stills: `stills/champion-shop`. Full lane: `full-e2e`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsXhA14seUVbetQzp8
