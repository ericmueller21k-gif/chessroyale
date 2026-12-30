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
- When the other player offers a draw on a phone, Accept and Decline take the whole row, so the arrows are away until you answer. All five don't fit at 360 px.
- Looking back opens after both first moves, since the line counts down the first one.
- On every board with a history, the arrow keys now leave a text box alone, and so do Alt, Ctrl and Cmd with an arrow.

**New text** (six languages): "Move {n} · Back to live", "Start · Back to live", "Your move · Back to live". Spanish, French and Portuguese say only "return", since the longer words were cut in the computer's chip. Each was measured whole in all 8 key sizes, up to move 128, and nothing moves as you step.

**Checks changed:** none edited or removed, no guard test.

**Tests:** the app's 5,378 unit tests and the typecheck pass. New: the picker's places (`board-logic.test.ts`, `castling.spec.ts`), and in `focus-mode.spec.ts` a promotion in Focus mode and looking back, with one player in Focus mode and one in the normal screen. Run here on phone and desktop: all of `board-tools`, `castling`, `focus-mode`, `finisher-1v1` and `ranked-1v1`. 64 passed and one failed: the new looking-back test, whose log caught the player's own last move (its moves come faster than sounds play). It now waits for that sound, and passed 16 of 16 repeats under load.

**Not done:** a promotion under Hollow's dark was not tried, and neither was one on Boingo's turned board during a real fight (its picker was measured on the board alone). No `@perf` run. No real phone.

**Lane:** targeted. It sits on `claude/1v1-feel` and merges after it. Stills: `stills/1v1-feel`, 6d0999e51 (`built-promotion-key-sizes.png`, `built-promotion-dark-phones.png`, `built-looking-back-key-sizes.png`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvayg1kLGEcxgu4Fwx
