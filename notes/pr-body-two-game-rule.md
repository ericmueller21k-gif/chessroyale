1 v 1: somebody who plays an engine's move every time goes to the silent pool after two games. J1's follow-up fixes are in it too.

**The rule** (`FAIRPLAY.duel.odds`, anticheat `duel-odds.ts`)
- Each move is priced: how likely an engine is to play it, over how likely a person at that level is. Won positions count.
- Two games in a row past the bar, or 3 to 6 past their own, put a player in the silent pool. The moves past each game's first 8 must agree.
- After one game a player is only noticed: our program reads their next games first, and their next search may take up to 30 s longer.
- Winning more than their rating expects raises a player's bar, up to a cap. A game not read yet breaks a row. The rule never locks anyone.

| An engine on every move, 114 people | Noticed after 1 | Pooled by game 2 | By 4 | By 6 |
|---|---|---|---|---|
| Our judge's engine | 95% | 89% | 98% | 99% |
| Stockfish 19 / 16 on a phone | 86 / 85% | 68 / 68% | 90 / 91% | 96 / 98% |
| Stockfish 10 | 73% | 28% | 62% | 80% |
| Ethereal 12 / weak Stockfish 16 | 52 / 50% | 18 / 18% | 43 / 44% | 61 / 58% |
| Toga II 3 / Glaurung 2.2 | 39 / 34% | 13 / 5% | 29 / 21% | 46 / 27% |

**Honest people:** none of the 835 who set the bars was pooled, nor any of 145 hard ones read once on the frozen numbers (that alone fits up to about 2 in 100 of such people). Carried on to 100 games each: about 1.8 per 1,000 pooled wrongly by two games, 1.6 by longer runs; about 6 for opening experts, strong new accounts and improvers.
**Limits:** those rates are a curve past what was seen. Only an engine on every move is measured. Games past Maia's range or under 4 readable moves aren't read. If a device sends no scores, game 1 waits up to 30 minutes.
**In the pool,** honest people read 1.5 times too low: 1.6% locked within 40 games (3.5% before the review's fix), 91% let out.

**J1's part** (reviewed: ship)
- Crowd matches still unread when 1 v 1 releases a player count once they're read. "Back to none" is no longer evidence.
- The full file, logged only: three checks on trial; its 1 v 1 checks start at each game's 5th judged move.

**What a player sees:** nothing new on screen. **Data:** one new table, `fairplay_duel_noticed`.

**Changed checks (old → new)**
- `deepFirst`: ["NEW"] → ["NEW", "OLD"]. A packed move: 10 entries → 12. The review bar in two texts may have a decimal.
- The lock's settings at 1 times: also without this rule's bars. The digest line ends with this rule's counts. Account tables: one more (`fairplay_duel_noticed`).
- A 1 v 1 Play press: 11 database reads → 12. The Cup's sign-off card names this rule when it's over its bar.
- J1's, in `full-file.test.ts`: "every move" → "against their level"; a cleared game read → left out; the sum averages how much likelier, not the evidence; "no counted move" → "past the first 4"; "left out" → "left out of the match scores".

**Lane:** full (`full-e2e`). Docs: `docs/areas/fairplay.md`, `docs/decisions/2027-01-01-two-game-rule.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
