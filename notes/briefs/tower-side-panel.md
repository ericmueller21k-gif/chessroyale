# Battle Tower on a computer: the boss turntable, the boss's words at his head, nothing cut off, the right column redone (Opus, effort high)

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

**And floor 14 (two bosses: Moo & Moon and Big Boy; still: notes/assets/tower-side/eric-dec7-d-two-bosses.png):** your pawn and the
God King shrink on a floor of two bosses, and the two bosses on the left are small, uneven and float, with the left's white space
unused. **Eric's design (Dec 8, ~6:15 p.m. Central Dec 7), his words:** "why aren't we using the space that we have on the left? ... it
looks at the space for these bosses in that white space available on all the different settings. Obviously on mobile, they don't have a
sprite because we don't have the room for that. So we're talking the wide frame views ... They should actually be standing in a little
3D circle sort of thing. And whosever turn it is, they get rotated to the front ... imagine they're all on the outside of a circle ...
like a disc, the bottom of the floor, it would rotate. So then whosever turn it is now front and center, and the other two are back
behind ... correctly utilizing the full width of this white space ... when you play solo bosses, they should be taking up space ... the
two in the background are going to be a bit smaller, because when it rotates they get sized up as the rotation happens ... whosever's
turn it is, that size of that sprite should be the same that it would be if you were playing a 1 v 1 against that boss, on the same
device, on the same screen."

So, on every layout that shows boss figures beside the board (the wide ones; phones keep no figures):
- **One boss:** he stands in the left space sized to use it (as big as the space allows, feet on the floor line, words at his head),
  and this size is THE boss size for that window.
- **Two or three bosses: the turntable.** A flat disc (a floor ellipse drawn in perspective, simple and in the game's pixel style) with
  the bosses standing on its rim. The boss whose turn it is stands front and center at exactly the one-boss size for that window; the
  others stand behind on the rim, smaller by depth and a little dimmer, never overlapping his face or words. When the turn passes, the
  disc rotates (one smooth turn, about 0.6 s, eased) so the next boss comes to the front and grows to full size as he arrives. Reduced
  motion: a short fade between places.
- Your pawn and the God King never change size with how many bosses there are.
- **Simplest build** (Eric, Oct 14: least code, least lag): positions on an ellipse and a scale by depth, done with transforms on the
  figures already drawn (no new canvas, no 3D engine); the disc one drawn shape. Reuse the existing boss figure components and the shared
  words placement (`speech-place.ts`), so the front boss's words sit at his head.
- Mockup first: a sheet at every wide key size for floors of 1, 2 and 3 bosses side by side (the front boss the same size as the one-boss
  cell), plus a short GIF of one rotation, in `notes/assets/tower-side/`.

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
