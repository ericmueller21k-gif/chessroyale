# A boss never takes a piece his own power held (Eric, Dec 4)

Eric, Dec 4, after a Stranger battle (shot: scratchpad eric-shots/106.png): "He also froze his queen with his normal attack on this turn and then
captured it the next turn. I think that's like a hard rule where you can't just freeze your queen and then take it for free, because then
he's just like way too... It's not even fun."

There is no such rule today (docs/areas/bosses.md; the Stranger's Frostfire freezes your most valuable piece, docs/decisions/2026-11-27-stranger-rules.md).

The director's call (record it in docs/decisions/2026-12-04-held-piece-safe.md): one rule for every boss, in the shared held-pieces path, not
per boss. **A piece that a boss's power kept from moving on the crowd's last turn can't be captured by that boss's next move.**
- Which holds count: Ginger's Freeze, Super Freeze and Blizzard, Boingo's pie freeze, Moo's Moonbeam stun, Folio's fold, the Stranger's Frostfire freeze and his storm's Ice, and any other hold in the board layer.
- **Pawns are not covered** (Eric, Dec 4: "The boss rule doesn't apply for pawns. He can freeze pawns and capture them unless there's like a
  measure that shows that's like a crazy winning position where he puts you in check or something just ridiculous. But typically I think
  it's going to be fine for it to capture pawns for the most part."). A held pawn may be taken, with two exceptions:
  - not when the capture gives check;
  - not when the capture swings the game by a lot. Propose this measure only if it's cheap with the boss's own search, as the drop in the crowd's eval from that capture against his best other move. Suggest a number from the sim (around 2 to 3 pawns), and the director decides.
  - Record both in the decision file.
- The exceptions, so the game never breaks: when every legal move he has captures such a piece (a held piece giving check whose capture is the only answer, say), he may take it. The Stranger's burn still burns a piece left on its square: that is the flee rule, not a capture.
- Where it applies: his engine move (the runner's boss move filter, like Sawyer's `bossStops`), his Maia brain, Full Moon / best-reply moves, the host's engine requests online, and the second device's check of his move. Solo and online alike.
- The judge and fair play: unchanged for the crowd. Note any place the eval assumes he can take it (e.g. `burnPawnLogit` reasoning).

Proof (boss lane, effort xhigh: rules and the engine):
- Unit tests in the board-layer / boss tests:
  - a frozen queen attacked is not taken next move, for each boss with a hold;
  - the only-legal-move exception;
  - online, the second device rejects a move that takes a held piece.
- Plus the boss kit (`packages/chess/test/boss-kit.test.ts`, `e2e/boss-smoke.spec.ts`).
- One sim run at one setting for the Stranger and Ginger (the bosses most changed), with the crowd's score before and after. If a boss falls clearly out of the pack, say so; the director decides any retune.
- Docs: docs/areas/bosses.md (the held pieces' rule), the Handbook line if the players' Handbook describes freezes.

**Every key size** (Eric, Dec 4, a standing rule): `KEY_SIZES` in scripts/key-sizes.mjs. The PR carries a sheet of every touched screen at all 8 sizes, each cell looked at against what Eric asked for.
