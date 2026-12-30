# 1 v 1: promotion on the pawn's own file, and looking back during a game

Eric (Dec 30), on the drawings: yes to both. "Always queen": no, players always choose.

**What changes for players**
1. **Promotion, on every mode's board.** The four pieces stand on the pawn's own file, from the promotion square down: queen, knight, rook, bishop, each a square wide. The tap that opens it never picks a piece. The column is light in dark mode too, where black's pieces used to vanish.
2. **Looking back in a 1 v 1.** A phone has an arrow at each end of the draw row, and a computer uses the arrow keys. The status line says "Move 6 · Back to live", and a tap on it returns.
   - No move or premove can be made while you look back.
   - The other player's move is heard and leaves you there. The line turns to "Your move · Back to live".
   - A premove made before you looked back still plays as your turn comes.
3. Focus mode has both.

**To know**
- When the other player offers a draw on a phone, Accept and Decline take the whole row, so the arrows are away until you answer. All five don't fit at 360 px. Decline comes up where Next was, so Accept and Decline take no tap for their first 0.6 s, on a computer too (`RANKED_1V1.drawAnswerWaitMs`).
- Looking back opens after both first moves, since the line counts down the first one.
- On every board with a history, the arrow keys now belong to a text box while it has words in it, Alt, Ctrl and Cmd with an arrow are left alone, and nothing steps while Resign's question is open.

**New text** (six languages): "Move {n} · Back to live", "Start · Back to live", "Your move · Back to live". Spanish, French and Portuguese say only "return", since the longer words were cut in the computer's chip. Each was measured whole in all 8 key sizes, up to move 128, and nothing moves as you step.

**Checks changed:** no guard test, and none removed. `castling.spec.ts`'s new promotion check measures against the 64 squares, which are a few pixels narrower than the wrap.

**Tests:** every unit folder (12,960 pass) and the typecheck. New: the picker's places, and a mouse's click beside it cancels (`board-logic.test.ts`, `castling.spec.ts`). In `focus-mode.spec.ts`: a premoved promotion in Focus mode, and looking back with one player on each screen, the draw offer's first moment and the chat box included. In `fit.spec.ts`: the picker at 1536 x 730 and in a fitted 1280 x 720, each piece within 0.75 px of its square. Run here on phone and desktop, all pass: `focus-mode`, `fit`, `piece-sounds` and `side-same-size` on this commit; `castling`, `board-colors`, `board-tools`, `finisher-1v1`, `ranked-1v1`, `tutorial-duel` and `squads-three-boards` on 088864b2e, before main's last four merges, which touch no 1 v 1 file.

**Review:** one pass by a fresh reviewer: no wrong move got out and the board was true on every return. Its four findings are fixed. Its note that a selected piece loses its highlight when you step back didn't happen here, by key, on either size.

**Not done:** a promotion under Hollow's dark was not tried, and neither was one on Boingo's turned board during a real fight (its picker was measured on the board alone). No `@perf` run. No real phone.

**Lane:** targeted. It sits on `claude/1v1-feel` and merges after it. Stills: `stills/1v1-feel`, 6d0999e51 (`built-promotion-key-sizes.png`, `built-promotion-dark-phones.png`, `built-looking-back-key-sizes.png`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvayg1kLGEcxgu4Fwx
