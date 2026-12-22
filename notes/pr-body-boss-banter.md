# Title: The bosses talk to each other on shared tower floors

**Lane:** boss. Eric, Nov 21: "they talk amongst each other a bit."

**What players see**
- On a Battle Tower floor of two or three, one boss says a line to another, who answers, in their own speech bubbles. It happens once
  as play starts, then about every 9 of your moves, 4 times a floor at most.
- It happens only on your own turn, with nobody else talking and at least 10 s of your clock left at the end. A power beginning takes it
  off at once. The same exchange never comes twice in a climb.
- On a phone a long line comes in two boxes, whole sentences in each. A split bar's box takes three smaller rows in the same height where
  two cut a long line's end off, so the bosses' other lines there are whole too.
- The tower's clerk speaks in his bubble in the lobby: a welcome the first time, good luck as he sends you up (you start for the elevator
  1 s later), and a word when you come down after a floor won or lost.
- On a computer or a tablet held sideways, a boss's words are drawn over every figure. Before, a boss in front could hide the words of
  one behind (Grex's horns over Smudgy's). A box that would cover another boss is lifted straight up, just past the top of his head.
- No figure, board or panel moves or changes size.

**Lines:** 86 of the bosses' 378 lines rewritten (wrong facts, lines that made no sense, British words, sentences too long for a phone's
box) and 11 of the clerk's (most told you to retry a lost floor; the climb goes on to the next). His 8 "run over" lines are gone: the
Dec 20 lines have that moment.

**Changed checks (old → new)**
- `tower-banter.test.ts`: a line at most 80 characters → 70, and whole in a phone's boxes; the clerk's moments five → four (`runOver` is gone).
- `e2e/areas.json`: `characters/tower-banter.ts` ran no spec → runs the tower's.

**New checks:** `tower-banter-pace.test.ts` (when it stays quiet) and one in `battle-tower-shared.spec.ts` ("the bosses talk to each other"; on
a computer it also checks that no figure covers any boss's words and no words cover another boss's face);
`speech-place.test.ts` (the lift).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrTrh7j7vgw7BPP76v
