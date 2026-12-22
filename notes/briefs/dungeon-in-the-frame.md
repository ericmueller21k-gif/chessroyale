# The dungeon sits in the game's frame, with buttons you can see (Eric, Dec 22: top priority)

**Eric, Dec 22, angry, on the Holiday Dungeon on his computer** (`notes/assets/dungeon-full-screen-dec22.webp` on this branch; look at it first):
"where's my screen, buddy? The left column, the right column. Why is the dungeon? It just took over the entire screen. ... we got to go clean up
this mess. So see why on how this is even possible ... And then look at the back button and the start over button. That like, that's, nobody can see
that."

## The cause (read by the director)
The dungeon was built as a page of its own: `App.tsx` (about line 3079) returns `TokenMaze` with no frame, and `.dt-root` is `position: fixed; inset: 0`
(`dungeon-tokens/dungeon-tokens.css`). Chess Town, which you enter it from, sits in the front door's frame on a computer (`town/TownPage.tsx`:
`COMPUTER`, `framed`, `FrontFrame`): the side menu on the left, the chat column on the right, the world in the middle.

## What Eric wants
1. **On a computer the dungeon sits in the same frame as Chess Town:** the same left menu, the same right column, working as in the town (its pages
   open over it as they do over the town), the maze in the middle. Reuse the town's frame and nav (`townNav`), never a copy. The canvas, the taps, the
   camera, the "!" and speech bubbles, the big map and the cards measure the middle box, not the window. Coming in from the town and going back,
   the columns never move or flash; the wipe before a fight covers the middle only if the fight keeps the columns too (a minion's fight has `GameFrame`).
   Leaving by the menu keeps the run (it's saved); say so if anything is lost. Phones and tablets stay full screen.
2. **Back and Start over you can see and tell apart:** same look as the town's own bar buttons and icons (find them, reuse them), clear against the
   snow and trees in light and dark mode, at every size. Start over wipes a run, so one stray tap must not do it: ask first, with the app's
   own confirm. If one is already there, say so.
3. While there, the same eye over the rest of its top line, line of text, minimap and tray: nothing tiny or lost in a corner on a big window. Smaller text
   over bigger boxes; nothing shifts; nothing hidden.
4. **Look through the rest of the dungeon's screens** for the same kind of thing (its cards, the end card, the wall's card, the big map, loading): anything
   that ignores the game's normal look or frame. Fix small ones here; list big ones for the director with a still each. The two-board fight is
   another helper's (`claude/two-boards-like-normal`); the pawn's sharpness another's (`claude/pawn-true-size`, may touch `dungeon-tokens/world.ts` and
   `art.ts`: keep out of the pawn's drawing).

## Proof
- **Send the director a still at 2000 x 1030 and a phone still as soon as the frame stands** (pushed to your branch, `docs/mockups/dungeon-frame/`): he sends
  them to Eric. Then the sheet at every key size plus 1536 x 730, light and dark.
- A check in `e2e/dungeon-tokens.spec.ts`: on a computer the side menu and right column are on the page at the same places as in the town, and the
  maze's box doesn't reach under them; Back and Start over inside the maze's box, at least 44 px, readable contrast. A line in `docs/rules/eric.md`: every
  screen of the game on a computer keeps the frame, naming that check. List every changed check, old and new.
- Update `docs/areas/dungeon-tokens.md` (and `hub.md` if the frame's page says otherwise); a decision note of at most 250 words.
- The maze's `@perf` check: the frame rate no worse than main's.

Branch `claude/dungeon-in-the-frame` from main. Lane: targeted. PR body at `notes/pr-body-dungeon-in-the-frame.md` on `claude/director-notes` (at most 40 lines).
American English everywhere; players' words follow `docs/rules/writing.md`.

Then read `git show origin/claude/director-notes:notes/briefs/rules-common.md` and keep to it.
