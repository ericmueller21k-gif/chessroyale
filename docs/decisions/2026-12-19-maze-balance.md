# The token maze's balance (Dec 19)

Eric: "a balanced amount of tokens to have and to get throughout the dungeon to make it somewhat challenging, not too hard or easy". The
sim (`npm run sim:dungeon`, reports/dungeon-balance.md) plays the maze through the game's code; the screen's move steps became
`startMove`, `endWalk` and `land` in state.ts so both share them.

- **Today tokens can't run out:** a stuck roll rerolls until the free king. Two settings, off in this PR, fix it with the limited start:
  `stuck: "held"` (a stuck roll lights a piece you hold) and `outOfTokens: "over"`.
- **The start is 22/6/6/7/3**, on the switch-on line, with presents and match rewards as they are. With Holly at Maia 900, the careful
  1200 player reaches Santa 87% of the time and the typical one 68%. The best line costs 23 tokens.
- **Switch the limits on with the match rewards**, not before: without them the typical player drops to 28%.
- **For Eric:** Holly at 1200 caps a 1200 player near 60% whatever the tokens, so she should be 900 (a maze edit). The careless
  target can't be met beside the typical one: four more pawns bring it to 29% and the typical to 78%. Richer presents with two fewer
  pawns play the same and make the near presents worth taking.

Targets: careful 85 to 90%, typical 60 to 70%, careless 30 to 40%, the best line well under the start.
