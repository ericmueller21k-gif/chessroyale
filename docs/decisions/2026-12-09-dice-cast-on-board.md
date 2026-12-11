# A rolled boss move plays on the board as its boss plays it (Dec 9, 2026)

**Eric (his phone, a floor of Babur and Chub & Chirp, after 1.e4):** "it rolled a boss move, the cow ray, no animation nothing happened".

**What happened.** The power ran. Replayed on Eric's floor (1.e4, Moonbeam rolled), the server used the roll, the hold landed on his c7
pawn and the bosses didn't move it. Two things made it look like nothing:
1. **No animation, by build.** The Dice Block (Dec 6) cast its moves with stand-ins of its own. After the reel, a hold drew nothing at all
   and an edit's board just changed, with a gold glow. The held piece's only mark was a faint ring (`dice.css`), barely visible on a pawn.
2. **On a floor of several, nothing of the Dice Block was drawn on the board.** The screens draw `PowerBoard` once a boss, from each
   boss's part of the view, and the parts carry no `towerItems` (they're the side's, on the view's top level). So the hovering cube, a
   Roadblock's barrier and anything a hold drew there never showed on a floor of two or three.

**The fix.**
- **Each move cast as its boss casts it** (`components/DiceCast.tsx`), from the reel's end, built from his own pieces: Ginger's ice bolt
  and ice (Freeze, Super Freeze), Moo's beam and burned crescent (Moonbeam, the Flurry 120 ms apart), Chandy's three rounds and dizzy
  stars (Rapid Fire), the hop's arc (Leapfrog), Wrangler's tug's slide (Lasso Drag), Alfil's fusion and thump (Tusks), Timber's teeth and
  splinters (Gnaw). A hold's mark stays drawn while it holds; the faint rings are gone.
- **The tower items' layer is drawn once, from the view's top level** (`ItemBoard` in BossPowers.tsx, on the boss, play and crowd
  screens), not inside each boss's `PowerBoard`.

**Calls.** The casting boss's own figure isn't drawn: he isn't on this floor, and the reel's card already shows whose move it is. Every
cast fits the cast's existing window (`DICE_BEATS.castAt` to `cast`, 1.4 s), so the moment's length, which the runner times the turn by,
is unchanged. No rule, server or protocol change. Super Freeze's big block (2.3 s to grow) doesn't fit, so its bolt goes to the block's
middle and each piece's own ice forms, as his block leaves them. Effects are made ahead while the roll is weighed.

Checked: the Dice Block test's Freeze is now on a floor of two (Babur and Chub & Chirp): the cube hovers, Ginger's bolt flies and his ice
holds the piece through his move. Frames of all nine moves are in the director's notes (`notes/assets/tower-menu-dice/`).
