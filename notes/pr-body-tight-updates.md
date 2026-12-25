# An update under an open page: a new item's crate says to reload, a 1 v 1 search goes on, no page without its styles

Pages an hour, a day and a week old were played against today's server, swapped under each game, crate, purchase, search and town. No game or coin was lost. Three things broke for the player, now fixed.

**What changed for players**
- **A crate with an item newer than the page:** the crate was spent and the item yours, but the page showed "Cannot read properties of undefined", and going back to the Crates tab broke the whole page. It now says to reload, with **Reload** in Done's place (an app installed on a phone has no reload of its own), and the reveal then shows by itself. The Forge Crate and the Welcome Chest do the same. A champion's window has Reload in Buy's place, the Welcome Champion Capsule's in Open's.
- **A 1 v 1 or Auto Chess search:** each deploy restarts the matchmaker, and the search ended with "Couldn't find a match. Try again." It now asks again, 10 times in a row at most (`RANKED_1V1.searchRetries`), so a server that stays down is told after about 20 seconds, where it was at once. A paused mode still says so at once.
- **The app's styles missing for some seconds after a deploy:** the whole page stayed unstyled. It now says "Couldn't load the game." (as for the app's script) and loads again by itself, once a minute at most.

**New words:** `crates.reload`: (none) → "Reload to see your new item."; `champions.reload` and `champions.capsuleReload`: "Reload the page to see…" → "Reload to see…". In every key size: branch `stills/tight-updates`.

**Checks**
- New: `duel.test.ts` "the server failing mid-search"; `shop.spec` "an item newer than the open page".
- `welcome-chest.spec` "a chest earned…": also an item newer than the page.
- `install.spec` "answered with the app's page": also the app's styles; its stand-in answer now has the server's `nosniff` header.
- `scoresheets.spec` "the Item Forger": also a Forge Crate item newer than the page. The crate's, the chest's and this one tap Reload and see the reveal.
- `champion-shop.spec` "a champion newer…": Buy greyed → Reload in Buy's place, which loads the page again.
- No other check removed or loosened, and no guard of Eric's rules changed.

**Lane:** targeted. The crate and search changes are in the app only: no roll, odds, coins, rating or stored data. `main.tsx` makes CI run the whole suite. #1798 also edits `Crates.tsx`, in other lines.

**Ran here, on the merge with main 07493e37c:** typecheck; all the app's unit tests (4,993 passed, 4 skipped); on a phone, all of `crate-banner.spec`, the four tests above that tap Reload or meet a newer champion, the app-files tests of `install.spec`, and most of `shop.spec`'s crate tests. The capsule's Reload has no test of its own. The other packages' full unit tests are left to `check`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv3b4BuBE1VkeXQvNi
