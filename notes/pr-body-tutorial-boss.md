# Boss Battle tutorial: the walk through town to Hollow, then a scripted fight with him

**What it is.** Part 3 of the tutorials (admins only while `TUTORIAL.live` is false): the small empty town (`claude/tutorial-town`, merged
in), then a real battle with Hollow. His bar, your bulbs, your champion and the clock; a dark square and a wrong move into it; Lights Out
at its real speed, then slowly with you finding the pieces; the checkmate from your champion's "Play move"; how a battle is won, lost and
paid. 40 lines, about 6 minutes with the walk (an estimate). Open it at `/?tutorial=boss`, or at the fight with `&at=hollow`. Pictures and
a phone video: branch `stills/tutorial-boss`.

**How.** Hollow's own rules, screens and animations on `SoloMatch`'s `demo` (one fixed script and seed). Nothing asks the server's match
or an engine.
- `tutorial/boss/`: `fight.ts` (the battle), `steps.ts` (the lesson), `words/en.json`. `tutorial/BattleView.tsx` draws any scripted battle.
- `SoloDemo.tried` (new, optional) and `skipTo` past Lights Out: a skip ahead keeps the bulb you lost and the script in step.
- `champion-whole`: an empty box over a champion's whole figure and crowns (`litBox`, `champions.ts`), sized per champion, with its test. Your
  pawn and he are lit as one box, drawn by this part for that step (`SideFrame`, `index.tsx`).
- A step's `clear` (new in the kit): what the narrator's box keeps off besides what's lit. Lights Out's steps name Hollow's box, prompt and meter.
- In a scripted battle, a Dice Block roll charges no reading time to the clock, and the move list shows no move times.
- Skipped part way, the screen goes black under the end card, so no scene or sound of his runs on.
- With no WebGL there's no town, and the part starts at the fight.

**What players see change outside the tutorial:** nothing. Real screens get `data-tut` names. In a scripted battle only, the boss isn't
marked as met and no power tip shows or counts.

**The walk:** its own notes, cost and checks are in `notes/pr-body-tutorial-town.md` (director-notes): 268 KB of pictures, 880 KB in all
after home has loaded; the frame rate on a real phone is not measured.

**Changed checks (old → new):** `e2e/tutorial-town.spec.ts` (new on its own branch): the walk ends on black → on black or on the fight's
first step, as the fight now follows. No check on `main` is changed or removed.
**New checks:** `tutorial-boss.test.ts` (the whole script without a screen, and from every step; the names it lights and its lines exist;
left part way, nothing goes on; his level is a new player's first battle's, Very easy; `&at=` a late step plays none before it on a busy device, which fails without its fix), `e2e/tutorial-boss.spec.ts` (phone and computer: start to end by the glow, nothing kept; the box covers
nothing lit, nor Hollow's box, prompt and meter; the board stays put when he's beaten; a skip in his power and in a move), two more in
`solo-demo.test.ts` (the skip past Lights Out; the Dice Block's roll, which fails without the fix).

**Not in it:** the other languages, held until the English is settled.

**Found on the way, fixed by #1693 (in main):** on a computer the Lights Out dock's "needs 70%" meter runs 14 to 20 px below the window.
One line points at that meter; its light follows the element, so it moves with #1693.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRte6uHxydhAJbtqJa9
