# Ranked 1 v 1 detection v2: the human-move check (Dec 1, 2026)

Eric (Dec 1): "flagged in about 25 moves, not 10 games"; "what if somebody ... slowly cheats up to 2,000?"; "we can actually build
something better". Numbers: `reports/fairplay-duel.md`; settings `FAIRPLAY.duel.human`; how: [fairplay.md](../areas/fairplay.md).

- **Each move against a person at their level:** Maia-3's chances there (30% blended with v1's fitted chances: without it, people who
  play less like Maia's average, the held-out rows, were flagged 5 to 15 times as often), as a mixture: an engine on a share p of
  moves, critical moments with their own share. One move tells {INFO} times what v1's did.
- **Priced on our residents' host, not devices:** phones can't run Maia beside the next game, and a player's own device can't price
  their own moves, so the host was needed anyway; $0.08 per 1,000 games. Same build, same numbers to the last digit (two processes,
  `residents-human.test.ts`). Untested: Maia on Safari's engine (its `Math.exp` differs from V8's); a device path would compare at
  ±0.0002. Real ARM phones' Stockfish determinism is still untested too (N-b): check the crowd lobby's disagreement logs from phone
  playtests before leaning on `disputeWatch`.
- **The anchor:** the lower of now and 50 games ago plus 150 (both read generously): the rating 50 games ago, not the window's lowest,
  because a slump would anchor an honest player below themselves. Kept in fair play's own trail, since games are purged.
- **The look-back** counts only what judging their earlier games as who they were adds over their own levels: a steady misfit adds
  nothing (no honest or held-out flag), a climb does.
- **Clock:** no data separates it (no clock in the sim, no known cheaters in real games): logged on the case page.
- **The bars**, set so no person drawn from Maia is flagged: every-move users after game 1 {G1}; 30% within 5 games {P5}, within 30
  {P30}; slow climbers {SC}. People from Maia {IN} per 1,000 over 30 games; held out {HELD}; stress {STRESS}. Faster bars catch more at
  game 1 for more held-out flags (the report's other sets). "Most after game 1 at every rating", "30% within 5" and "climbers before
  +300" aren't met: I didn't buy them with honest flags.
- Unpriced moves aren't read (the fallback inside the mixture flagged a test's person).
