# Review: the champion's save in the Battle Tower (claude/tower-save)

Read `notes/briefs/rules-common.md` first. You are an independent reader: read-only on the code, push only your report, to
`notes/reviews/tower-save.md` on `claude/director-notes` (pull --rebase before pushing). About 30 to 45 minutes. No browser runs of whole specs.

**What to read:** `git diff origin/main...74629d71e3b708a70ab301698d0512ca7eb97b46` (branch `claude/tower-save`), its PR body
`notes/pr-body-tower-save.md`, `docs/areas/battle-tower.md`, `docs/areas/god-king.md`, `docs/rules/eric.md` (the lines on the God King, the
tower and the save), and `docs/decisions/2026-10-24-king-save-off-on-altered-boards.md`.

**What Eric asked (Dec 23):** "We need to turn back on the God King saving in Battle Tower ... Like once per game, he still does his save."
Earlier (Dec 7), on why it was off: "he dies and then he can't use any of his moves".

## Part 1: is it right? (MERGE, or MERGE AFTER FIXES with file:line)
1. Once a floor, never twice: solo and party, after a reload, a reconnect, a restart of the server's object, a rematch of the same floor, and
   the next floor starting with it fresh.
2. He gets up with the same charges; every item still works after it; nothing is spent or paid twice; tickets, lives and the move count stay right.
3. Floors of one, two and three bosses: whose reply is shown, whose turn it is afterwards, and the rage meters.
4. Old clients and old servers with the new optional field `lastStand.back` (a deploy in the middle of a floor).
5. The clock: does the scene cost the player time, in solo and in a party with one player's app in the background?
6. Boss Battle, raids and every other mode unchanged. The Hidden Boss still blocks his help.
7. Break each new guard once and see a test fail. List the ones no test catches.

## Part 2: a question, no code
He sits out while a boss's power has changed the board (`boardAltered`, `sideBoardAltered`). In the author's simulations he was ready on about
29% of turns with two bosses, 22% with three, and 0% against Hollow. Big Boy has a narrower test since Nov 18 (`standAltered`): he sits out
only where the power takes away the very reply the Last Stand would replay. **Could every boss use that narrower test safely, in the tower and in
Boss Battle?** Boss by boss, in a short table: what would go wrong (a reply the board doesn't allow, a hidden piece of Hollow's shown, a wrong
number from the judge), and what share of turns he would then be ready. Say what you'd do and how big the change is. Eric decides.

Send the director the short version: the verdict, the fixes, and one paragraph on part 2.
