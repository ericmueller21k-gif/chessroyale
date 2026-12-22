# The question to leave follows the game in every mode, and two cut lines

- **1 v 1, a computer's side menu:** its question, left open into the game, went on saying "no result, and no rank change". It now changes to Resign and what that costs. The gear already did. Both use one function (`duelExit`), and what a 1 v 1 records is unchanged.
- **Squads, side menu:** opened in the votes and left open into the bracket, it said Resign and only left. It now resigns.
- **A page picked in the side menu during a maze fight** opens once the maze has the result.
- **Under a result,** the review's line about a move always shows its points. It takes two rows where one is too narrow, in the same box.
- **A trade's locker:** "Tradeable Dec 30" is over the foot of the picture, so the item's name can be read. The card keeps its size.

**The question opened before play and left open into it.** "Side" then goes to the page picked, here Settings.

| Mode | Before play | In play | Tapping it, from the side menu and the gear |
|---|---|---|---|
| 1 v 1 | Leave, no result | Resign, with its cost | A loss, both |
| Squads | Leave | Resign | Side: resigns. Gear: by reading only |
| 50 v 50, bots | Leave, nothing on your record | Resign, a loss | Side: Settings. Gear: "You resigned" |
| 50 v 50, online | Leave, a bot takes your seat | Resign, a loss, a bot takes your seat | The same |
| Raid with bots | Leave, nothing on your record | Resign, a loss | The same |
| Tower floor | Free before your 2nd move | Resign, costs a life | Side: Settings. Gear: "Defeat" |
| Minion's fight | Leave, counts as a loss | Resign, a loss | Side: the maze, then its own "Leave the dungeon?". Gear: "You resigned" |
| The pair | As #1675 left it | As #1675 left it | #1675's own check, not rerun here |
| Auto chess | Leave, nothing recorded | The same | Side: leaves. Gear: by reading only |

An online raid with other players was not played. It uses the same code as the online 50 v 50.

**Checks:** no existing check changed or removed. Five new ones, in `ranked-1v1`, `resign`, `two-boards`, `boss-review` and `trades`. Each fails on the starting point and passes here (the 1 v 1 one fails there on a computer only: a phone has just the gear). `ranked-1v1.spec.ts` guards a rule in `eric.md`: it only gained a test. Typecheck and the 1 v 1, ranked and two-board unit tests pass. CI hasn't run. Targeted lane, on top of #1675. Stills at every key size: branch `stills/leave-questions-2`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuYKfFZZuNajsKZ9fB
