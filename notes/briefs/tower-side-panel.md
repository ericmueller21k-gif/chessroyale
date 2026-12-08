# Battle Tower on a computer: the boss's words at his head, nothing cut off, the right column redone (Opus, effort high)

Effort high: placement logic shared by every boss, a layout at every key size, and a redesign (mockup first).

**Eric, Dec 7 (Battle Tower floor 13, Smudgy, his computer; stills: notes/assets/tower-side/eric-dec7-a.png and -b.png on
claude/director-notes):**
- "I haven't fixed the text being in the right spot for these bosses. It's so embarrassing that this is still an issue. It should just be
  very simple. They approximate where the head is." Smudgy's bubble ("Artist at work. Wet paint!") sits at his feet, bottom left, with
  the whole column empty above his head.
- "The king gets cut off on the right ... is there a reason that it's being hard cut off there? ... we should just have it be expanded."
  The God King figure (right of the board, beside your pawn and the two hearts) is cut by the window's right edge.
- The redesign he asked for: the right column's top says **Battle Tower** larger, **Floor 13** under it, and the **two hearts** (your
  lives) under that, where nothing is now; the settings gear stays there. The hearts leave the spot beside your pawn, so your pawn and the
  God King move left, whole. ("Those 3 icons are going to be gone anyway": find out what the three icons beside the gear are and say so
  in the mockup's notes.)

**More from Eric, Dec 7 (still: notes/assets/tower-side/eric-dec7-c.png):**
- "I have no idea what this border around the king that appears is. We need to get rid of that." When the God King's menu (Play move /
  Strike) opens, a rounded black box is drawn around his figure. Remove it (find what draws it and why; if it marks a tap target or
  focus, show that some other way that draws no box, or not at all).
- The moves panel: "we have all this extra space below where the moves are ... maybe this moves thing could be a bit bigger and take up
  that space that's above the pawn and the king ... about twice the size of what it is now." Put it in the mockup: the moves panel about
  twice as tall, into the empty space above your pawn and the God King, at every computer and tablet size. Check how the column looks in
  a party ("Play with friends": teammates beside the board) and say what changes there; the moves panel keeps priority over other
  things in that column.
- "Everything I've said needs to be checked on every screen device size that we use and see if it makes sense or not. Always, always,
  always." Every change here gets the key-size sheet, every cell looked at, and the PR lists any size where the idea doesn't hold.

**And floor 14 (two bosses: Moo & Moon and Big Boy; still: notes/assets/tower-side/eric-dec7-d-two-bosses.png):** "all I did was go
to the next floor and look at how different the size of my king and the pawn are. And then look at the guys on the left. They look
horrendous." On a floor of two bosses, your pawn and the God King shrink to well under their size on a one-boss floor, and the two
bosses on the left are small, uneven and float at odd heights. Eric's standing rule (docs/rules/eric.md): a figure keeps its size
against the others on every screen. Fix the cause: one figure scale for the whole battle screen at a window size, the same on a floor of
one, two or three bosses (the boss column lays two or three out at that scale, evenly spaced, feet on a line, words at their heads), and
your pawn and the God King never change size with how many bosses there are. Sheets at every key size for floors of 1, 2 and 3 bosses,
side by side, so the sizes can be compared at a glance. This is part of the mockup too.

**1. The words (build, no mockup needed).** The shared placement is `speech-place.ts` (Dec 2, docs/decisions/2026-12-02-bubbles-above-heads.md:
"his head read from his drawing, the bubble above it when the room holds it, else beside him"). Find out why Smudgy's words land at his
feet here (the tower's screen not using it? his head read wrong? the room measured wrong?) and fix that cause for every boss and every
screen that shows a boss beside the board, not Smudgy alone. Then prove it: a key-size sheet for each tower boss with his words up
(`?power=` or a line forced), every cell looked at by you; one focused e2e check in an existing spec that the bubble's bottom sits within
a few pixels above the head (or beside it when there's no room above), for two bosses at a computer and a phone size. **Write in the
decision note why this kept coming back** (Eric has raised it more than once) and what in the code now stops it.

**2. Nothing cut off (build).** Find why the figures run past the window (our layout, not the browser) and fix it so the God King, your
pawn and the boss are whole at every key size (`KEY_SIZES`), in every boss screen that uses this column, not only the tower.

**3. The right column (mockup first).** Mock Eric's design at the three computer sizes and the tablet sizes (and say what a phone shows:
phones may not have this column). Push the mockup sheet to `notes/assets/tower-side/mockup.png` on your branch, write
`notes/MOCKUP-READY` with a 5-line note, push, then go on building it as mocked (the director shows Eric; changes come as a message).

**Rules:** `docs/rules/eric.md` (nothing hidden, nothing shifts: the column keeps its size while hearts are lost; every key size; a
figure keeps its size against the others), `.claude/LESSONS.md`. Run `node scripts/impact.mjs` first and `--diff` before the last push.

**Lane:** targeted (shared placement and layout). Branch `claude/tower-side-panel` from origin/main. A decision note under 250 words.
The area pages (`docs/areas/bosses.md`, `battle-tower.md`, `god-king.md` as they apply). Push at each real step. PR body (40 lines at
most; checks old -> new; stills' paths) in `notes/pr-body.md` ON YOUR BRANCH, push, stop. Don't open a PR. Commits end with only
`Claude-Session: <your session URL>`. American English.
