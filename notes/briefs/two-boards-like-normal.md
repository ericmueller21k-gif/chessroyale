# The two-board match looks and works like a normal minion's fight, with a second board (Eric, Dec 22: top priority)

**Eric, Dec 22, angry, on Cocoa and Nutmeg's fight in the token maze** (his still, a computer, about 2000 x 1114 device pixels:
`notes/assets/two-boards-dec22.webp` on this branch; look at it first):
"Look at how small my guy is on the right. ... make them reasonable. ... They're the size of fucking ants. And then I also lost my trophy to
automatically. ... it doesn't even have the same goddamn like things a normal game, like our normal game does, like the same settings and
everything. ... what's the fuck is this leave button? The only difference should be 2 boards than our normal goddamn code. So go look at how a
normal minion looks, and you're just putting 2 boards there, and everything else from the UI standpoint should be the same. But obviously, like
some stuff's gonna have to shrink because we've got 2 boards."

## What's wrong
`screens/TwoBoards.tsx` is a second, bare screen: its own top line ("Two boards", a text "Leave"), small portraits, no gear or settings, no boss
figures, no move list. The boards take every pixel, so your pawn and the God King are squeezed to about 35 px in the corner.

## What Eric wants
A normal minion's fight in the maze (`startSolo("raid", { dungeon: ask })`, `screens/Boss.tsx` / `Play.tsx`, `components/BossDock.tsx`) with a second
board beside the first. Everything else the same, from the SAME components, never look-alikes:
- the same top bar, gear and settings, sound, the same way to resign or leave with its same confirm, chat or panels if a minion's fight has them;
- the two minions drawn as figures as a minion is in his fight, each by his own board, with his bar, name and speech bubble;
- your pawn and the God King at the size and in the places they have in the normal fight. Rule (docs/rules/eric.md): a figure keeps its size against
  the others on every screen. The boards give way, not the figures: on a computer make the boards smaller;
- the move list, move arrows back and forward, premoves, board colors, piece sets, hints, the end page: whatever the normal fight has.
Where two boards leave no room (a phone), say what shrinks or is left out and why; smaller text over bigger boxes. Phones stay stacked, wide screens
side by side (Eric, Dec 18).

## How
1. First list, side by side, everything the normal minion's fight has and what this screen has (a table in your PR body's draft). Take stills of both
   at every key size plus 1536 x 730 and his 2000 x 1114.
2. Prefer making the normal fight's screen take one or two boards over patching the second screen; delete what's then unused. Keep the coordinator
   (`two-boards.ts`: one clock, one God King pool, the board pick).
3. **"Lost ... automatically":** find every way this fight can end as a loss without him losing on a board: Leave's second tap, a reload or a deploy's
   refresh (nothing is kept on the device: "A reload starts the match again"), a hidden tab, one lost board ending both, a load or engine failure.
   Reproduce each in the maze and report what each costs (a life, the token). Bring it in line with a normal minion's fight, which is kept on the
   device and comes back after a reload. Don't change the rule "one lost board loses the match" without asking the director.
4. **Send the director a still at 2000 x 1114 and one phone still as soon as the layout stands** (push them to your branch under
   `docs/mockups/two-boards/`), before polishing: he sends them to Eric.
5. Update `docs/areas/two-boards.md`, a decision note (at most 250 words), `e2e/two-boards.spec.ts` (list every check changed, old and new); a check that
   your pawn and the God King are the same size here as in a normal minion's fight at each key size.

Branch `claude/two-boards-like-normal` from main. Lane: targeted, with the `@perf` two-board check. PR body at `notes/pr-body-two-boards-like-normal.md`
on `claude/director-notes` (at most 40 lines). Another branch, `claude/no-disc-under-pawn`, removes the seat disc under pawns in `BossDock.tsx`; leave that to it.
American English everywhere; players' words follow `docs/rules/writing.md`.

Then read `git show origin/claude/director-notes:notes/briefs/rules-common.md` and keep to it.
